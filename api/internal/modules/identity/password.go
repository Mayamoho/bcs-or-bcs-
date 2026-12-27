// Package identity owns users, passwords and login sessions.
package identity

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"strings"

	"golang.org/x/crypto/argon2"
)

// argon2id settings recommended by OWASP: 19 MiB of memory and 2 passes.
const (
	argonMemory  = 19 * 1024 // KiB
	argonTime    = 2
	argonThreads = 1
	argonKeyLen  = 32
	argonSaltLen = 16
)

// hashSlots lets only two hashes run at once. Each needs 19 MiB, so a burst of
// logins can never use up the memory of a small server.
var hashSlots = make(chan struct{}, 2)

// acquire waits for a free slot, or stops when the caller gives up.
func acquire(ctx context.Context) error {
	select {
	case hashSlots <- struct{}{}:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// HashPassword returns a text that contains the settings, the salt and the hash.
func HashPassword(ctx context.Context, password string) (string, error) {
	if err := acquire(ctx); err != nil {
		return "", err
	}
	defer func() { <-hashSlots }()
	salt := make([]byte, argonSaltLen)
	if _, err := rand.Read(salt); err != nil { // a new random salt for every password
		return "", err
	}
	key := argon2.IDKey([]byte(password), salt, argonTime, argonMemory, argonThreads, argonKeyLen)
	enc := base64.RawStdEncoding
	return fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s", argon2.Version, argonMemory, argonTime, argonThreads,
		enc.EncodeToString(salt), enc.EncodeToString(key)), nil
}

// CheckPassword compares a password with a stored hash.
func CheckPassword(ctx context.Context, password, stored string) (bool, error) {
	parts := strings.Split(stored, "$") // "", argon2id, v=..., m=..., salt, key
	if len(parts) != 6 || parts[1] != "argon2id" {
		return false, fmt.Errorf("unknown password format")
	}
	var memory, time uint32
	var threads uint8
	// Read the settings from the hash, so old hashes still work after a change.
	if _, err := fmt.Sscanf(parts[3], "m=%d,t=%d,p=%d", &memory, &time, &threads); err != nil {
		return false, err
	}
	salt, err := base64.RawStdEncoding.DecodeString(parts[4])
	if err != nil {
		return false, err
	}
	want, err := base64.RawStdEncoding.DecodeString(parts[5])
	if err != nil {
		return false, err
	}
	if err := acquire(ctx); err != nil {
		return false, err
	}
	defer func() { <-hashSlots }()
	got := argon2.IDKey([]byte(password), salt, time, memory, threads, uint32(len(want)))
	return subtle.ConstantTimeCompare(got, want) == 1, nil // takes the same time for any input
}
