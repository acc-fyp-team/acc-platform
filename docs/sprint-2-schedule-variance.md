# Sprint 2 — planned against actual

Sprint 2 runs 2026-12-15 to 2027-01-04.

Each card in Sprint 2 carries a due date of its own. Those dates were set at
sprint planning, before the work was broken down, and several of them moved
once we understood what depended on what. This note records where each card
actually landed and why, so the record can be read without guesswork.

The dates below are the dates each card's work was merged into `main`, taken
from the merge commits themselves.

## Where each card landed

| Card | Planned | Merged | Variance | PRs |
|---|---|---|---|---|
| S2-16 Deploy system on cloud | 15 Dec | 15 Dec | on time | #15 |
| S2-17 Connect mobile app to cloud API | 15 Dec | 17 Dec | +2 days | #16 |
| S2-1 Roles and permissions screen | 18 Dec | 22 Dec | +4 days | #17–#20 |
| S2-5 Activate and deactivate users | 19 Dec | 22 Dec | +3 days | #17–#19 |
| S2-2 Approval workflow for deletes | 22 Dec | 24 Dec | +2 days | #23–#24 |
| S2-3 Immutable audit trail | 28 Dec | 24 Dec | **4 days early** | #25–#26 |
| S2-4 Password reset and login lockout | 24 Dec | 25 Dec | +1 day | #27–#28 |
| S2-11 Projects sorted by phase and progress | 17 Dec | 26 Dec | +9 days | #29–#30 |
| S2-6 Materials with low stock alerts | 18 Dec | 27 Dec | +9 days | #31–#32 |
| S2-7 Material requests and approvals | 24 Dec | 27 Dec | +3 days | #33 |
| S2-8 Moving average cost of materials | 27 Dec | 27 Dec | on time | #34 |
| S2-9 Supplier management | 20 Dec | 28 Dec | +8 days | #35 |
| S2-12 Assign workers with wage type | 31 Dec | 29 Dec | **2 days early** | #36–#37 |

Two cards landed on their planned date, two landed early, and nine landed
between one and nine days after it. **No card fell outside the sprint
window.** The sprint is the unit we committed to; the card-level dates are a
planning aid inside it, and they moved as the plan met the work.

## Why the dates moved

**The order the cards were planned in did not match the order they could be
built in.** Three dependencies only became clear once the work started:

- **S2-10 Attendance needs S2-12 Assign workers.** Attendance is recorded
  against an assignment, not against a project, because the wage a day is
  worth is on the assignment. Built in the planned order, the attendance
  screen would have shown nothing and could not have been tested. S2-12 was
  pulled forward and finished two days early so S2-10 could follow it. S2-10
  moved from 30 Dec to 31 Dec as a result.
- **S2-8 Moving average cost needs S2-6 Materials.** The average is worked
  out from the stock movements, so the movements had to exist first. S2-6 was
  planned for 18 Dec and S2-8 for 27 Dec, which happened to be the right
  order; S2-6 itself slipped to 27 Dec, which pushed both to the same day.
- **S2-14 Purchase orders needs S2-9 Suppliers.** A purchase order is raised
  against a supplier. S2-9 was planned for 20 Dec and landed 28 Dec, so S2-14
  could not start before that.

**The sprint opened with a dependency of its own.** S2-1 roles and
permissions, S2-2 approvals and S2-3 the audit trail all sit underneath every
other screen: a delete that needs approval, and a change that has to be
recorded, are wired into each module as it is built. Those three were done
first, which pushed S2-11 and S2-6 later than their planned dates even though
neither card grew in size.

**Two defects cost time.** A migration had to be rolled back and regenerated
when a date column was declared with the wrong type, and twice an unused
declaration broke the build after it had already reached `main` (#22 fixes
the first of these). Both are recorded in the repository history rather than
being tidied away.

## What we changed in how we work

- Before a screen is built, the reference screen is read first, including its
  stylesheet, not just its markup. Three differences on the projects screen
  were found and fixed this way after the fact; nothing since has needed that.
- Every page is checked for unused top-level declarations before it is
  committed, because the build treats them as errors and the failure surfaces
  on the deploy rather than locally.
- Only one person generates a database migration at a time, or the model
  snapshot conflicts.

## Remaining cards

Re-planned on 29 Dec against what is actually left, with the dependencies
above respected:

| Card | Owner | Planned |
|---|---|---|
| S2-15 Permission based search | — | 30 Dec |
| S2-10 Attendance per project | Faseeha | 31 Dec |
| S2-13 Field view for site engineers | Rehan | 1 Jan |
| S2-14 Purchase orders for materials | Rehan | 2 Jan |
| UI consistency pass | all three | 3 Jan |

All of these fall inside the sprint window.
