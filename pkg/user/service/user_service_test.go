package user_service

import (
	"encoding/json"
	"testing"
)

func TestUserInfoKeepsOfficialFormat(t *testing.T) {
	raw, err := json.Marshal(UserInfo{})
	if err != nil {
		t.Fatal(err)
	}
	const want = `{"VerifiedName":null,"Status":"","PictureID":"","Devices":null,"LID":null}`
	if string(raw) != want {
		t.Fatalf("got %s, want %s", raw, want)
	}
}
