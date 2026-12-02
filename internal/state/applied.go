package state

// Applied is one project's state at a commit on its main branch, with what
// the server needs to place it on that branch: what `docqet apply` sends.
type Applied struct {
	Parents     []string `json:"parents"`
	CommittedAt string   `json:"committedAt"`
	State       State    `json:"state"`
}
