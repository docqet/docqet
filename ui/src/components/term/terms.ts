/*
 * What each of Docqet's own words means, for the popover a Term opens. Taken
 * from Docqet's concept docs, in docqet/concepts/,
 * shortened to what someone looking at the page needs. Stability and maturity also have popovers of
 * their own, on their marks; these are for where they label something.
 */
export type TermId =
  | "project"
  | "product"
  | "area"
  | "feature"
  | "capability"
  | "rule"
  | "concept"
  | "problem-space"
  | "solution-product"
  | "solution-technical"
  | "persona"
  | "serves"
  | "uses"
  | "problem"
  | "constraint"
  | "initiative"
  | "mechanism"
  | "component"
  | "archetype"
  | "gap"
  | "product-gap"
  | "technical-gap"
  | "tradeoff"
  | "open-decision"
  | "unstable-dependency"
  | "risk"
  | "risks"
  | "spread"
  | "exposure"
  | "evidence"
  | "readiness"
  | "step"
  | "part"
  | "stability"
  | "maturity"
  | "rubric"
  | "quality"
  | "outcome"
  | "contribution";

export type TermEntry = {
  /** What it's part of, above its name in its popover, such as "Solution space". */
  within?: string;
  name: string;
  /** What it is, in a sentence or two. */
  means: string;
  /** An example, or how it differs from what it's easily mistaken for. */
  more?: string;
};

export const TERMS: Record<TermId, TermEntry> = {
  project: {
    name: "Project",
    means:
      "One piece of software that describes itself to Docqet: a folder marked by a docqet.yaml, often a repository, or one package in a repository with several. Its docs say what the software can do and the rules it follows; its code and tests do it and prove it.",
    more: "A hotel's booking app is one project; its billing service is another. Each is indexed on its own, then shown together as their product.",
  },
  product: {
    name: "Software product",
    means:
      "The end result of one or more pieces of software working together to accomplish a high-level goal, such as a web app, a mobile app and the API behind them. Each piece is a project, and Docqet shows a product's projects together, as one picture.",
    more: "A hotel's booking app and its billing service make one product, Hotel.",
  },
  area: {
    name: "Area",
    means:
      "A part of the product that groups the features belonging together, so a large product can be seen a part at a time. It's a plain grouping: features name it, and it has no language of its own.",
    more: "Guest stays is an area, with Reservations and Front desk in it; Billing is another, with Guest bills and Payments. A feature in no area is allowed, and shows on its own.",
  },
  feature: {
    name: "Feature",
    means:
      "A part of what the product offers its users or the business, with an identity that lasts: the part of the software someone comes to, and would name. Capabilities name it, and its maturity comes from theirs. It can be in an area.",
    more: "Reservations is a feature: taking bookings and handling changes to them, before the guest arrives. A feature is named with a noun; its capabilities, with verb phrases.",
  },
  capability: {
    name: "Capability",
    means:
      "The software's ability to produce one particular result of value, by itself or by letting someone produce it, as part of a feature, solving part of one or more problems. Each has its own stability level.",
    more: "Book a room is a capability of Reservations: its result is a guest with a room held for their stay. A capability is named with a verb phrase, for what can be done in its feature. It serves the personas of the problems it solves.",
  },
  rule: {
    name: "Rule",
    means:
      "A business rule: a promise the software keeps, which the business decided, and could decide differently. It's something that must always be true, or must never happen, in the product's words, and says what and why, never how the code enforces it.",
    more: "“A room can't be double-booked” is a rule. So is “cancelling 48 hours ahead is free”. A rule from outside, which the business can't change by deciding to, is a constraint. A rule can respect one, promising something more specific to keep to it.",
  },
  concept: {
    name: "Concept",
    means:
      "What one of the product's words means: what it is, what it's made of, how it relates to other concepts and what states it moves through. A word that means two things is two concepts.",
    more: "A booking: “a guest's hold on one room for a stay”.",
  },
  "problem-space": {
    name: "Problem space · Why",
    means:
      "Why the software exists: its personas, problems and constraints. The pain, who has it, and what any solution must keep to, in the words of the people who have it. It would still be true if the software didn't exist.",
    more: "The rest is the solution space: its product side says what the software does about the why, its technical side how that's built. Links only point toward why, so a problem never names what solves it.",
  },
  "solution-product": {
    within: "Solution space",
    name: "Product · What",
    means:
      "What the software does, seen from outside, in the business's words: its areas, features, capabilities, rules, concepts and initiatives. The half of the solution anyone using it can see.",
    more: "Each feature answers a why, naming the problems it solves and how, and stays the same however it's built. The how serves it, and the what never names the how.",
  },
  "solution-technical": {
    within: "Solution space",
    name: "Technical · How",
    means:
      "How the software is built, seen from inside, in the code's words: its mechanisms and components. The half of the solution nobody using it can tell.",
    more: "Each mechanism and component names the capabilities it serves, the what, and could be rebuilt completely without changing them. The code points back at it.",
  },
  persona: {
    name: "Persona",
    means:
      "A type of person the software serves, written as one invented person so it's easy to picture: who they are, the context they work in, and what they care about. What they need is in the problems they have.",
    more: "Maria, front desk clerk, who takes bookings and checks guests in and out. What serves her and what she uses are two different things, and her readiness counts only what she uses.",
  },
  serves: {
    within: "How a persona relates",
    name: "Serves",
    means:
      "A feature or capability serves a persona when it solves one of their problems, directly or indirectly, whoever takes its action. Getting its result is being served by it.",
    more: "Directly: a feature that says it solves the problem. Indirectly: a capability that feature's answer relies on. The clerk who sees a room is ready is served by the housekeeper marking it clean. A problem's readiness counts everything that serves it, but a persona's counts only what they use.",
  },
  uses: {
    within: "How a persona relates",
    name: "Uses",
    means:
      "A persona uses a capability when they take its action themselves: a direct relationship, as the capability names them. They use a feature when they use any of its capabilities.",
    more: "The housekeeper uses Mark rooms clean, and the clerk who sees the room is ready is served by it. A capability the software runs on its own is used by nobody. A persona's readiness counts only what they use.",
  },
  problem: {
    name: "Problem",
    means:
      "A pain point one or more personas share, said in their words without naming the software: why the software exists. Features say which problems they solve, and how.",
    more: "“A guest's room is given to someone else” is a problem the front desk clerk has; Reservations solves it, through booking a room. A problem would still be true if the software didn't exist, and one nothing solves yet is shown as such.",
  },
  constraint: {
    name: "Constraint",
    means:
      "A rule that comes from outside, which nobody on the team can change by deciding to: a law, a contract, a policy set elsewhere, or a fact of the world. Capabilities follow it as they do a rule, and problems name the constraints they're subject to.",
    more: "Invoice numbers run in sequence, under tax law: the invoices capability follows it, as it would a rule. Rules, mechanisms and components can respect it, keeping to it their own way. One nothing keeps to yet is shown as such.",
  },
  initiative: {
    name: "Initiative",
    means:
      "A named body of work, such as the MVP or what comes after it. It names the personas its work is for, and capabilities say which initiatives they're part of. With one initiative as the scope, alone or with some areas, features or personas, every page and number counts only what's in it.",
    more: "Busy season, in Hotel Bookings: group bookings, the waitlist and room status, across two features. Unlike a feature, it's a stretch of work, not a lasting part of the product.",
  },
  mechanism: {
    name: "Mechanism",
    means:
      "How something works across a whole project, such as deployment, authentication or tenant isolation, so you need the whole picture to change it safely. It applies to every capability its project serves.",
    more: "A component is one part of the code; a mechanism is built once and relied on everywhere. Expect a handful per repository.",
  },
  component: {
    name: "Component",
    means: "One part of the code, and what to know before changing it, named the way the code names it. One component can serve several capabilities.",
    more: "A booking app's bookings component is where a room is held and double-booking is prevented. Something that works across the whole project is a mechanism instead.",
  },
  archetype: {
    name: "Archetype",
    means: "A kind of thing components are, such as a CLI, a service, a web app or a job, as the project names its own kinds.",
    more: "Each component says which it is, so anyone can see what kinds of thing build each capability. A part within a bigger component is that component's kind unless it names its own.",
  },
  gap: {
    name: "Gap",
    means:
      "A known shortfall that needs work nobody has done yet, such as building, deciding, designing or testing, written down so people see it before they depend on it. We mean to close it, and when and how is up to us.",
    more: "A bug isn't one: fixing the code closes it, so it goes in the issue tracker. Nor is what a capability's level already says, or relying on something less stable. A product gap is one someone using the software would notice; a technical gap, one only someone working on the code would. One we'll never close is a tradeoff instead.",
  },
  "product-gap": {
    name: "Product gap",
    means:
      "A gap someone using the software would notice: something it doesn't do yet, or does short of what's intended, that needs work nobody has done yet. It's written down rather than hidden, and we mean to close it.",
    more: "Such as a room calendar that can't be used from the keyboard. Something only someone working on the code would notice is a technical gap.",
  },
  "technical-gap": {
    name: "Technical gap",
    means:
      "A shortfall only someone working on the code would notice, written down on its mechanism or component. It shows on every capability that relies on it. Technical debt is a technical gap.",
    more: "Such as nothing testing a correction of a correction in a ledger.",
  },
  tradeoff: {
    name: "Tradeoff",
    means:
      "Something chosen over an alternative on purpose, with its benefit and drawback, that we've decided to live with. It's a decision, not something left to do.",
    more: "A booking holds one room, so a family that needs two makes two bookings. On a feature, a tradeoff is something decided never to build.",
  },
  "open-decision": {
    name: "Open decision",
    means:
      "A question about what's intended that hasn't been settled yet, recorded so it isn't lost or quietly decided in code. Once it's answered, it's deleted, and the answer is written as whatever it became.",
    more: "Does an early arrival's stay start that day? One whose answer could change what people rely on is rated as a gap is, with impact, likelihood and reach, read about the change its answer could bring, and has a risk that counts in exposure.",
  },
  "unstable-dependency": {
    name: "Unstable dependency",
    means:
      "A capability at Alpha or later that depends on one at a lower level, so what it needs can change under it. Nobody writes it down: it's worked out from what each capability says it depends on, and goes once what it depends on reaches its level.",
    more: "Check-in at Beta depending on room booking at Prototype. It has a risk, as a gap does, that counts in exposure: what a change would cost is always inconvenient, for most, and how likely it is comes from the level depended on, from expected on a Prototype to unlikely on a Beta.",
  },
  risk: {
    name: "Risk",
    means:
      "How much this one gap, or rated open decision, could cost the people relying on it, scored from 0 to 100. It weighs how bad it would be, how likely it is and how many it reaches by how much people count on each capability it's on: more the higher its stability, and more again where it breaks what that level promises. Its verdict says whether it's OK to leave open: acceptable (under 33), tolerable (33 to 66) or unacceptable (67 and up).",
    more: "A certain damaging gap reaching everyone that breaks what GA promises is 100. Only possible, it's 76, still unacceptable; on a Beta capability, where it breaks no promise, 48, tolerable.",
  },
  risks: {
    name: "Risks",
    means:
      "What's missing, undecided or given up on purpose, anywhere in the software: its gaps, open decisions and tradeoffs. Each is product or technical, as its kind says, and can be on docs on either side, so they're kept together rather than under one.",
    more: "A gap, or an open decision once it's rated, has a risk: what's at stake in leaving it open. A tradeoff has none, since nothing's left to do, but says what was given up in exchange. Each list filters by kind.",
  },
  spread: {
    name: "Spread",
    means:
      "How one gap's risk spreads across the capabilities it's on: how many have each score, highest first, such as “76 on 1 · 48 on 2”. Of two gaps with the same risk, the one on more capabilities at that score comes first.",
    more: "A gap in something many capabilities rely on, such as a product mechanism, spreads further than one on a single capability. It orders gaps; it isn't a total. What the gaps on some capabilities put at stake together is their exposure.",
  },
  exposure: {
    name: "Exposure",
    means:
      "How much the known problems here could cost the people relying on it. It's risk for the whole thing: the gaps and open questions on a feature, area, project or what a persona uses, scored together, with the same 0 to 100 score, bars and verdicts as a gap's risk.",
    more: "Each capability starts from its worst gap or rated decision. Its other gaps can raise the score but never push it into a worse verdict, so a capability whose gaps are all acceptable stays acceptable. The capabilities are then averaged, GA counting most and drafts not at all. Readiness is maturity less exposure.",
  },
  evidence: {
    name: "Evidence",
    means:
      "Places in the repository that say they verify or implement a rule, capability, mechanism or component, found from annotations in the code. It's optional: without any, a rule holds on trust.",
  },
  readiness: {
    name: "Readiness",
    means:
      "Whether people can rely on it today: how far along it is, less what the known problems could cost them. It's our recommendation, from what's written down beside the software, and you're the judge.",
    more: "It's maturity less what exposure puts at stake: maturity × (1 − at stake), where an acceptable exposure takes off up to 9%, a tolerable one up to 35%, and an unacceptable one the rest. It always comes with its steps: what would raise it. A persona at 70% is Viable: most of what they need can be relied on day to day.",
  },
  step: {
    name: "Step",
    means:
      "Something that would make it more ready, and by how much: promoting a capability to its next level, which raises maturity, or closing a gap or answering a rated open decision, which lowers exposure. They're grouped by kind, and rolled up by part, one level down: a feature's gaps are one step, closing them all, and so are its decisions and its promotions.",
    more: "They're what could be done, not a finish line: software that keeps growing is never done, and whether any of it is worth doing, and when to stop, is yours to judge. A gap scored 0 everywhere raises nothing, so it isn't one.",
  },
  part: {
    name: "Part",
    means:
      "Where readiness could rise, one level below what's being looked at: a product's parts are its areas, an area's its features, a feature's its capabilities, and a capability's its steps. A gap or decision open in more than one part is a part of its own.",
    more: "A part's steps of one kind are one row, worked out with all of them done at once, so the higher up you look, the fewer and bigger the steps. Open one to see its steps one level down, each still adding what it adds where you were.",
  },
  stability: {
    name: "Stability",
    means:
      "How much people can count on this capability today, as its team declares it: Prototype, Alpha, Beta or GA. It only changes when someone promotes or demotes it. A capability not started yet is a draft, with no level.",
    more: "Beta is the bar for real use: settled enough to rely on. A level is about dependability, not quality. Only capabilities have one; features, areas and projects have a maturity instead.",
  },
  maturity: {
    name: "Maturity",
    means:
      "How far along the work is: its capabilities' stability, taken together, as a percentage for a feature, area or project. Stable capabilities count for more, and drafts don't count. It falls in one of four bands.",
    more: "Starting new work lowers it a little, even though nothing got worse. It says how far along the work is, not whether to rely on it: that's readiness.",
  },
  rubric: {
    name: "Stability rubric",
    means:
      "What each stability level generally expects, grouped by quality such as usability, reliability and security, so the people depending on a capability and the people building it share the same picture of its level.",
    more: "“A bad release can be undone” is one of Beta's outcomes.",
  },
  quality: {
    within: "Stability rubric",
    name: "Quality",
    means:
      "One of the ten questions the stability rubric asks before someone depends on a capability, such as security's “Is it protected, and does it follow the rules?”. Each level expects more of it, as expected outcomes.",
    more: "It's built into Docqet, the same for every project, so nobody declares it. Tests, docs and logs aren't qualities: they're ways one might be met.",
  },
  outcome: {
    within: "Stability rubric",
    name: "Expected outcome",
    means:
      "What should be true of a capability at a level, for one quality, such as “A bad release can be undone” at Beta. A capability's level claims every outcome it expects, unless a gap, tradeoff or open decision affects it.",
    more: "It's built into Docqet, so nobody declares it, and it's named as outcome:<quality>/<level>/<id>, such as outcome:reliability/beta/undo-release. Its level is in its name, so moving it to another level renames it.",
  },
  contribution: {
    name: "Contribution",
    means:
      "What one project of a product says about its part of a capability another project declares: a body and nothing else. Every product doc is declared once, in one project, and the others add to a capability with a contribution rather than declaring it again.",
    more: "It has no name, description, links or level: those are the capability's. Its part's shortfalls are gaps on the capability, and its annotations are the capability's evidence.",
  },
};
