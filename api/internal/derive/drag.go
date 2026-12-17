package derive

import (
	"slices"

	"github.com/docqet/docqet/api/internal/combine"
)

// DragPart is one of the three parts of what's missing from 100% readiness.
type DragPart string

// The parts.
const (
	DragLevelsToGo    DragPart = "levels-to-go"
	DragOutcomesUnmet DragPart = "outcomes-unmet"
	DragAtStake       DragPart = "at-stake"
)

// Drag is what drags a readiness down most: the largest of its three parts,
// Points its size, and within it the one capability, gap or decision that
// would give back most, with GivesBack, the readiness it would give back on
// its own. For levels to go it's the capability that would give back most
// at GA, with what's open on it still open; for outcomes unmet or what's at
// stake, the gap or decision that would.
type Drag struct {
	Part       DragPart
	Points     float64
	Capability *combine.Capability
	Gap        *combine.Gap
	Decision   *combine.Decision
	GivesBack  float64
}

// dragOf returns what drags the readiness of some started capabilities,
// whose figures are base, down most, with their steps one at a time, or nil
// with nothing missing. Each candidate's give-back is worked out the way its
// step is: promoting to GA on its own, or closing or answering on its own.
// docqet:implements capability:view-readiness
func dragOf(p *combine.Product, parts []capabilityShare, base figures, steps []Step) *Drag {
	d := &Drag{Part: DragLevelsToGo, Points: base.levelsToGo}
	if base.outcomesUnmet > d.Points {
		d.Part, d.Points = DragOutcomesUnmet, base.outcomesUnmet
	}
	if base.atStake > d.Points {
		d.Part, d.Points = DragAtStake, base.atStake
	}
	if d.Points <= gainsNothing {
		return nil
	}

	if d.Part == DragLevelsToGo {
		for n, part := range parts {
			if part.capability.Stability == "ga" {
				continue
			}
			changed := slices.Clone(parts)
			changed[n], _ = shareAt(p, part.capability, "ga")
			f, _ := figuresOf(changed)
			if gives := f.readiness - base.readiness; d.Capability == nil || gives > d.GivesBack {
				d.Capability, d.GivesBack = part.capability, gives
			}
		}
		return d
	}

	// The gaps and decisions in the part: those leaving an outcome short, or
	// those putting something at stake.
	in := map[string]bool{}
	for _, part := range parts {
		if d.Part == DragOutcomesUnmet {
			for _, s := range part.short {
				for _, e := range s.by {
					in[e.key] = true
				}
			}
			continue
		}
		for _, e := range part.open {
			in[e.key] = true
		}
	}
	for _, s := range steps {
		if (s.Kind != Close && s.Kind != Answer) || !in[openKey(s)] {
			continue
		}
		if d.Gap == nil && d.Decision == nil || s.Gain > d.GivesBack {
			d.Gap, d.Decision, d.GivesBack = s.Gap, s.Decision, s.Gain
		}
	}
	return d
}
