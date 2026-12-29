package contracts

import "testing"

func TestShortName(t *testing.T) {
	for in, want := range map[string]string{
		"Rahim Uddin": "Rahim U.", "Md. Abdul Karim": "Abdul K.", "Md. Karim": "Md. K.", "Ayesha": "Ayesha", " ": "?", "নুসরাত জাহান": "নুসরাত জা.", "রফিকুল ইসলাম": "রফিকুল ই.",
	} {
		if got := ShortName(in); got != want {
			t.Errorf("ShortName(%q) = %q, want %q", in, got, want)
		}
	}
}
