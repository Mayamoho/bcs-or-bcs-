package identity

import (
	"context"
	"strings"
	"testing"
)

func TestPasswordHash(t *testing.T) {
	ctx := context.Background()
	a, err := HashPassword(ctx, "Secret123")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := HashPassword(ctx, "Secret123")
	if a == b || strings.Contains(a, "Secret123") || !strings.HasPrefix(a, "$argon2id$") {
		t.Errorf("hashes must be salted argon2id: %s", a)
	}
	if ok, err := CheckPassword(ctx, "Secret123", a); !ok || err != nil {
		t.Errorf("the right password was refused: %v", err)
	}
	if ok, _ := CheckPassword(ctx, "secret123", a); ok {
		t.Error("a wrong password was accepted")
	}
	if _, err := CheckPassword(ctx, "x", "plain text"); err == nil {
		t.Error("an unknown format must be an error")
	}
	cancelled, cancel := context.WithCancel(ctx)
	cancel()
	hashSlots <- struct{}{} // fill both slots, so the next hash has to wait
	hashSlots <- struct{}{}
	if _, err := HashPassword(cancelled, "x"); err == nil {
		t.Error("a cancelled request must not wait for a slot")
	}
	<-hashSlots
	<-hashSlots
}

func TestValidation(t *testing.T) {
	bad := func(check func(map[string]string)) bool { f := map[string]string{}; check(f); return len(f) > 0 }
	for email, wantBad := range map[string]bool{"a@b.com": false, "a.b+c@mail.example.org": false, "": true, "a": true, "a@b": true, "Name <a@b.com>": true, "a@b.com,c@d.com": true} {
		if got := bad(func(f map[string]string) { checkEmail(f, email) }); got != wantBad {
			t.Errorf("email %q: bad = %v", email, got)
		}
	}
	for password, wantBad := range map[string]bool{"Secret12": false, "পাসওয়ার্ড১২": false, "short1": true, "onlyletters": true, "1234567890": true, strings.Repeat("a1", 40): true} {
		if got := bad(func(f map[string]string) { checkPassword(f, "p", password) }); got != wantBad {
			t.Errorf("password %q: bad = %v", password, got)
		}
	}
	for name, wantBad := range map[string]bool{"কাওসার": false, "A": true, "Line\nbreak": true, strings.Repeat("x", 101): true} {
		if got := bad(func(f map[string]string) { checkName(f, name) }); got != wantBad {
			t.Errorf("name %q: bad = %v", name, got)
		}
	}
}
