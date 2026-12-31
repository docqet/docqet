package state

// Applied is one project's state at a commit on its main branch, with what
// the server needs to place it on that branch: what `docqet apply` sends.
type Applied struct {
	Parents     []string `json:"parents"`
	CommittedAt string   `json:"committedAt"`
	// IndexedBy is the version of the docqet that indexed it, if it says.
	IndexedBy string `json:"indexedBy,omitempty"`
	State     State  `json:"state"`
}
