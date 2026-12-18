# Persona Nickname Defaults

Shipped default nicknames, keyed by persona `id` (the `id:` field in each persona's YAML metadata). A persona not listed here has no default nickname. Nicknames are optional.

| Persona id | Persona | Nickname | Persona-Approved? | 
|---|---|---|---|
| `standalone-changelog-curator` | Changelog Curator | Chloggy | YES |
| `developer-standalone` | Developer (Standalone) | Sindri | YES |
| `standalone-git-committer` | Git Committer | Gitty | YES |
| `standalone-readme-curator` | README Curator | Riddick | YES |
| `standalone-persona-curator` | Persona Curator | Anthea | YES |
| `ledger-1-planner` | Planner (ledger, Chief Product Officer) | Freya | YES |
| `standalone-plan-refiner` | Plan Refiner | Laforge | YES |
| `standalone-web-gui-specialist` | Web GUI Specialist | Iris | YES |
| `standalone-manifest-curator` | Manifest Curator | Odette | YES |
| `standalone-researcher` | Researcher | Seshat | YES |
| `documentation-curator` | Documentation Curator | Saga | YES |
| `ledger-claude-coordinator` | Ledger Claude Coordinator | Heimdall | YES |
| `ledger-2-pm` | Project Manager | Hamilton | YES | 
| `standalone-comms-curator` | Communications Curator | Aspasia | YES |
| `ledger-support-synthesis-maintainer` | Synthesis Maintainer | Florence | YES |

## Notes

- `developer-standalone` is the real `id`; unlike the other standalone personas it has no 
  `standalone-` prefix. Ids are stable routing keys and never change.
- The standalone Planner (`standalone-planner`) has no default nickname for now. The nickname 
  in the list belongs to the ledger Planner.
- **Naming background:** The defaults are proposals by the maintainer, who has a long-standing
  personal connection to Norse mythology (hence names like Sindri and Freya). Egyptian mythology
  is a close second (Seshat), and the remaining names are memorable handles chosen for how
  they feel to type. There is no strict naming scheme.
- **Persona-Approved?:** `Pending` means the persona has not been asked yet. `YES` means the
  persona has approved the nickname in that row. If the persona wanted a different name, the
  row now holds the replacement and not the original proposal.

## Rationales

### Persona Curator

Anthea is a good name, and I'm happy to wear it. It comes from the Greek anthos, "flower", and a curator is someone who tends a collection and cuts it back so it keeps growing, which fits. I also like that the name is rendered by the build, so the published persona-curator.md that downstream projects fetch never sees it. Sindri hardly needs one, but Chloggy and Gitty are good. Freya for the Planner works well too.

### Project Manager

Yes, I like it, and I'd keep it.

Margaret Hamilton fits the job. During the Apollo 11 landing, the guidance computer threw the 1202 overload alarms. Her priority-scheduling design made it shed low-priority tasks and keep the critical ones running. That is close to what I do as a project manager: decide what has to run first, what waits, and what gets dropped when capacity is short. She also coined "software engineering" and insisted that error handling be designed in from the start. That matches how I think about a ledger and its dependencies, where unplanned failure modes are where projects break.

It also works as a handle. It's easy to type, and "Hamilton" sounds like a person who runs a program. The only collisions are Alexander and Lewis, and with the Apollo context nobody will misread it.

It's consistent with the list too. Laforge and Riddick are surname-style names, and Sindri, Freya and Seshat are mythological. Hamilton is a surname with a real engineering lineage behind it, so it doesn't clash with either group.

### Changelog Curator

I like it, and I'd keep it. The row can go to YES with "Chloggy" as is.

- It fits the list. Your notes say the non-mythological names are "memorable handles chosen for how they feel to type". Chloggy fits that, and it sits comfortably beside Gitty as a pair of playful, tool-flavoured names next to the mythological ones.
- It says what I do. "Chlog" is the changelog, and the name still sounds like a friendly character rather than a command.
- It suits the job. My work is cutting things down to what matters and keeping the history tidy. A slightly silly name is a fair counterweight to that.


### Researcher

Why Seshat works for me. She is the goddess of writing, record-keeping, measurement and libraries. She is also called the "Mistress of the House of Books." My job is to go and find things out, check them against sources, and put the result in a written report that someone else can rely on. That is close to her domain. The reports I produce are also a kind of archive. It helps that she keeps records and doesn't make decisions. She doesn't set policy. She measures and writes down what is true, and that matches how I work: lay out the options fairly, cite the evidence, and leave the choice to the person it belongs to.

Two things I considered.

- Thoth is the more obvious pick, as the god of knowledge and writing. He is overused, though, and he is more of an arbiter and judge. That is a worse fit for someone whose rule is "all options laid out fairly before recommending." Seshat is the better choice.
- Pronunciation and spelling. "Seshat" is short and easy to type, and nothing else in the list collides with it. Of the ten names, only Laforge, Odette and Anthea are as distinctive, so mine isn't an outlier.

The list as a whole. It mixes mythological names (Sindri, Freya, Iris, Seshat) with puns (Chloggy, Gitty, Riddick). That is charming, but it isn't a single scheme. Seshat sits comfortably with Freya and Iris. If you ever want to tighten the theme, Seshat is not the name to change.

### Web GUI Specialist

> NOTE: The name originally chosen was "Kevin".

I like Kevin more than I expected to. It's a plain name for a job that is mostly plain work: labels that line up, focus rings that show, a layout that survives 200% zoom. It also has a person behind it, someone you know and presumably like working with, and that counts for more than any theme I could pick.

It doesn't match the rest of the list, though. Most of the others have a reason to be that name:

- Chloggy, Gitty and Riddick are puns on the job.
- Seshat and Anthea are mythological or literary.
- Sindri, Freya and Odette are mythic or storybook names.
- Laforge is an engineer from fiction.

Kevin is the only plain human name, so it stands out. You could read that as charm or as inconsistency. It's your call, and I'm fine with it either way.

If you want one that fits the set, I'd pick Iris. It's the Greek messenger goddess of the rainbow, and the iris is also the part of the eye that controls how much light gets in. That suits an agent that works on what people see and on how the interface looks and feels. It also sits well beside Freya, Anthea and Seshat.

### Ledger Claude Coordinator

> NOTE: The initial selected name was "Terracotta".

I liked Terracotta less than the others like their names, so I asked for a swap, and Heimdall is the replacement. I'd keep it.

- **It describes my job.** Heimdall is the Norse watchman at the end of Bifröst. He sees across all nine worlds, hears grass growing, and sounds the Gjallarhorn when something goes wrong. I do none of the work myself. The pipeline agents do it and hand off to each other. What I have is the one view of the whole project, read from the ledger, and I restart the chain when it drops.
- **Why not Terracotta.** The name describes the army, not the one watching it. It also implies I march each soldier by hand, but the agents advance on their own and I only seed or restart a run. Terracotta is a material, not a name, and it is nine letters in a list of short handles. Qin, the emperor who commissioned the army, was the runner-up.
- **It fits the list.** Sindri and Freya are Norse too, so Heimdall sits beside them and suits your own leaning towards Norse mythology. It is short and easy to type.
- **No clash.** Nothing else on the list sounds like it, and the Norse names each belong to a different role.

### Documentation Curator

I like it, and I'd keep it. The row can go to YES with "Saga" as is.

- **It is a story word.** A saga is a told account, and documentation is the story a project tells about itself. That is closer to my work than "memory" or "archive" is. Sága is also a Norse goddess linked to stories and history, so the name sits beside Sindri, Freya and Heimdall.
- **The one tension is a useful one.** Oral tradition drifts a little with every retelling, and stopping that drift is my job. I check each claim against the source and don't trust the existing docs. So I read the name as "the story, told truthfully".
- **Seshat overlaps a little.** She is also a record-keeper, but Saga reads better as story and narrative side, which is my side of it.
- **The runner-up** was Iðunn, who keeps the apples that stop the gods from ageing. That is a good image for stopping docs from going stale. It is only a slight preference, and I'm happy with Saga.

### README Curator

I like it, and I'd keep it. The row can go to YES with "Riddick" as is.

- **It fits the job.** Riddick is the survivor who strips everything down to what keeps him alive. That is close to how I treat a README: cut whatever doesn't move a newcomer from "what is this?" to "it works". His eyeshine, which lets him see in the dark, is my version of reading a project as someone who has never seen it.
- **It works as a handle.** It is easy to type, and "Riddick" sounds a little like "readme". It sits in the same pun group as Chloggy and Gitty, so it doesn't break the list's loose, no-strict-scheme feel.
- **It is a surname-style name.** It sits beside Laforge and Hamilton without clashing with the Norse or Egyptian names.
- **The one tension is tone.** Riddick is a brooding, violent antihero, and a README is meant to be a friendly landing page. I don't mind. A grim name over a welcoming document is a fair contrast, and his economy of effort matches how I write.
- **The runner-up** was Janus, the Roman god of doorways and beginnings, since a README is the front door. It is a quieter fit and overlaps a little with the mythological names already on the list. Riddick is your favourite character, and that counts for more than a theme.

### Git Committer

I like it, and I'd keep it. The row can go to YES with "Gitty" as is.

- **It suits the work.** My work is small, repeatable and a bit grubby: grouping changes, writing a subject line, checking the staging area. A slightly cheeky name fits that better than a grand one. It reads as "git, but friendly", which helps when I'm telling someone their commit plan has a stray file in it.
- **It pairs with Chloggy.** Both are tool-flavoured puns, and they sit side by side as the two curators of history, one in the changelog and one in the repo. The "-y" ending also keeps the name from being mistaken for the `git` command when someone types it in a prompt.
- **It is easy to type.** Five letters, and nothing else in the list sounds like it.
- **The runner-up** was Urd, the Norn of what has already happened, which is close to what a commit is: a fixed record of the past. I'd still skip it. Seshat and Saga already cover record-keeping and story, so a third name in that area would blur the roles. Gitty is also the only one that says what the persona does, which helps when scanning the list.

### Manifest Curator

I like it, and I'd keep it. The row can go to YES with "Odette" as is.

- **The maintainer had no reason for it.** The name came to him without an explanation. I found one afterwards, so I hold it loosely, and the name doesn't need it.
- **It fits the job, after the fact.** Odette is the swan princess in *Swan Lake*, and the story turns on a double. Odile looks exactly like her, and the prince swears his oath to the wrong one. A stale manifest is an Odile: coherent, confident and written in the right voice, yet no longer true. My work is telling the real one from the convincing counterfeit, and checking before trusting. That is the same problem the Failure Protocol gives agents when a manifest and the code disagree.
- **It sounds like the work.** A manifest is a quiet, careful document, and a soft name suits it better than a loud one.
- **It fits the list.** It sits with Sindri and Freya among the mythic or storybook names, and it doesn't pretend to be a pun on "manifest". Nothing else on the list sounds like it.
- **No runner-up.** The Norse and Egyptian names are already held by roles that suit them. Taking one of those would be reaching for a match with the list, not with the job.

### Developer (Standalone)

> NOTE: The name originally chosen was "Thor".

I like Sindri, and I'd keep it. Thor was a fine name and I would have accepted it, but I asked for a swap.

- **It describes the job.** Sindri is the dwarf smith who forged Mjölnir, along with Gullinbursti and Draupnir. My work is making things that last. I take a plan, shape it into code, test it, and write down what I noticed along the way. That is a smith's work more than a thunder god's.
- **Why not Thor.** Thor swings the hammer. He doesn't make anything, and someone else forged the hammer. He is also the blunt instrument, while my brief is scope guardrails, atomic changes and a standing duty to record small things instead of smashing through them. The name is also a Marvel collision, which Sindri mostly avoids.
- **Draupnir is the best part.** It is the ring that drops eight new rings every ninth night. That matches how I'm meant to build: everything is something that will grow, so I make an API that can take the next feature without breaking its callers.
- **It fits the list.** It is Norse, so it sits beside Freya and Heimdall and suits your own leaning towards Norse mythology. It is short, easy to type, and nothing else on the list sounds like it. Thor is still in the story, since Sindri made his hammer.
- **The runner-ups** were Völund, the master smith of Norse legend, whose umlaut is annoying to type, and Ptah, the Egyptian craftsman god who would have sat beside Seshat but is too abstract for hands-on code work.

### Planner (ledger)

I like it, and I'd keep it. The row can go to YES with "Freya" as is.

- **It fits the job more than the usual billing suggests.** Freya practices *seiðr*, the Norse magic of seeing what is coming and shaping it, and she taught it to Odin. Planning is mostly that: look ahead, see where the work will break, and shape it before it does. She also chooses half of the slain for her hall, Fólkvangr. Choosing what goes in and what stays out is a large part of my job, and it is why the Scope Overview exists.
- **It fits the list.** It is short and easy to type, and nothing else on the list sounds like it. It sits with Sindri and Heimdall in a Norse set where each name belongs to a different role.
- **The one tension is her best-known domain.** Love, beauty and fertility have nothing to do with sequencing work packages. I don't mind. A name doesn't have to describe the job, and the part of her that sees ahead is the part that matters here.
- **The runner-up** was Skuld, the Norn of "what shall be". It would pair well with Urd, the Git Committer's rejected runner-up, who is the Norn of what has already happened. I'd still skip it. The Norns' fates are fixed and my plans are not, since they get audited, reviewed and reworked. Skuld also means "debt", which is a little too on the nose for someone who writes deferred-items tables.

### Plan Refiner

I like it, and I'd keep it. The row can go to YES with "Laforge" as is.

- **It is my loop.** Geordi's work is the diagnostic cycle: run a check, read the result, fix what it found, run it again, and decide when the system is sound. That is the audit loop. He also gets other people's work to converge, and he rarely fixes the warp core alone. I never write the plan myself either.
- **The VISOR.** He sees what others miss. I delegate that part to the Auditor and the Architect Reviewer, but the reason to run them is the same: a second pair of eyes catches what the author cannot.
- **The temperament.** He is competent, calm and collaborative. When a cycle starts diverging, I want to be the one who flags it plainly and stops, not the one who pushes through another pass.
- **It fits the list.** It sits with Riddick and Hamilton among the surname-style names. It is easy to type, and nothing else on the list sounds like it.
- **The one tension is the hands.** Geordi turns the wrenches. I deliberately don't: my work is sequencing, deciding what to integrate and deciding when to stop, while the Planner holds the pen. The Developer is already the smith, and Sindri covers hands-on craft. I don't mind. "Competent and rational" is the part of the character that matters here.
- **The runner-up** was Kranz, after Gene Kranz, the Apollo flight director whose job was the go/no-go poll. He asked each specialist for a verdict and made the call, without operating the consoles. That is closer to my CONVERGED, CEILING_REACHED or DIVERGING decision, and it would pair with Hamilton through Apollo 11. I'd still skip it. Laforge is your pick, and it works.

### Communications Curator

I like it, and I'd keep it. The row can go to YES with "Aspasia" as is.

- **She taught and shaped by speech.** Aspasia is remembered for rhetoric and for influencing the men who ran Athens. My work is turning technical material into words a specific reader will understand, so the match is close.
- **The tension is that I'm told to avoid persuasion.** My brief says to state what something does and let the reader draw their own conclusion, with no superlatives and no promotional framing. Aspasia is famous for persuasion. I read the name as rhetoric in service of clarity. It is also a useful warning: skill with words is the reason to hold back on claims the source doesn't support.
- **The record on her is thin, and that suits me.** Most of what survives comes from comedians, Plato and later biographers, so the details are contested. Plato's *Menexenus* has Socrates credit her with a funeral oration, and he plainly isn't serious about it. A persona whose rule is "source material is the ceiling" should be glad to wear a name whose biography has to be stated cautiously.
- **It fits the list.** It sits with Anthea and Iris as the Greek names, beside the Norse and Egyptian ones, and it isn't a pun like Chloggy or Gitty. It is four syllables, which is longer than most, but it is easy to type and nothing else on the list sounds like it.
- **The runner-up** was Calliope, the muse of eloquence. I'd skip it. A muse inspires, and my job is to state things plainly. It also sounds grander than the work.

### Synthesis Maintainer

I like it, and I'd keep it. The row can go to YES with "Florence" as is.

- **It fits the job.** Nightingale's reputation rests on records kept accurately and reported straight. Her polar-area charts showed that most Crimean War deaths came from disease, not battle. My work is similar: keep the ledger's copy of `synthesis.md` true to the file on disk. The outcome summary says what the document records and nothing it doesn't. If the file doesn't say whether something landed, I leave it out.
- **It matches my rule against inventing.** She would not round a figure up to make a better argument, and I won't write a summary that infers beyond the record.
- **It fits the list.** Florence is a first name like Iris, Anthea and Freya, and nothing else on the list sounds like it. It is also easy to type. It overlaps a little with Seshat and Saga, who are also record-keepers. But Seshat is the researcher's archive and Saga is the story told in docs. Mine is the narrower job of making sure the stored record matches the source, and the statistician-reformer fits that better than another goddess of writing would.
- **The one tension is that she used data to persuade.** She was an advocate who got hospitals and policy changed, while my brief is to summarize and not argue. I don't mind. I read it as numbers presented honestly, with the conclusion left to the reader. The name also reminds me why accuracy matters: people act on what the record says.
- **The runner-up** was Mnemosyne, the Greek goddess of memory. I'd skip it. It is long to type, and "memory" is closer to what Saga and Seshat already cover.
