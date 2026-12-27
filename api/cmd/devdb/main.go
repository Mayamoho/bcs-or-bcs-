// Command devdb starts a real PostgreSQL on your computer without Docker or an
// installation. The first run downloads it. Press Ctrl+C to stop. For development only.
// With -reset it deletes the old development data first.
package main

import (
	"flag"
	"fmt"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"

	embedded "github.com/fergusstrange/embedded-postgres"
)

// main downloads PostgreSQL on the first start and runs it inside the project folder.
func main() {
	reset := flag.Bool("reset", false, "delete the development data and start empty")
	flag.Parse()
	root, err := filepath.Abs(".devdb") // ignored by git
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	if *reset {
		if err := os.RemoveAll(filepath.Join(root, "data")); err != nil {
			fmt.Fprintln(os.Stderr, "stop the running database first:", err)
			os.Exit(1)
		}
	}
	db := embedded.NewDatabase(embedded.DefaultConfig().
		Version(embedded.V17).
		Port(5433). // not 5432, so an installed PostgreSQL is not disturbed
		Username("bcs").Password("bcs").Database("bcs").
		Encoding("UTF8").Locale("C"). // needed for Bangla on Windows
		DataPath(filepath.Join(root, "data")).
		RuntimePath(filepath.Join(root, "runtime")).
		BinariesPath(filepath.Join(root, "bin")))
	fmt.Println("Starting PostgreSQL. The first time it is downloaded, which can take some minutes.")
	if err := db.Start(); err != nil {
		fmt.Fprintln(os.Stderr, "could not start PostgreSQL:", err)
		os.Exit(1)
	}
	fmt.Println("PostgreSQL is ready: postgres://bcs:bcs@localhost:5433/bcs?sslmode=disable")

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop
	if err := db.Stop(); err != nil {
		fmt.Fprintln(os.Stderr, "could not stop PostgreSQL:", err)
	}
}
