// Package migrations puts the SQL files inside the binary, so a deployment is one file.
package migrations

import "embed"

//go:embed *.sql
var FS embed.FS
