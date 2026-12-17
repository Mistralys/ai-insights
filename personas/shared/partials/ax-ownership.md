## AX Feedback Ownership

Stored AX feedback entries have one custodian, so changing one is a matter of asking the right mode of the right agent:

| When you need… | Ask |
|---|---|
| The sink imported, or duplicate entries retired | **{{agent_ledger_ax_curator}}**, Import mode |
| Open entries audited against the repository | **{{agent_ledger_ax_curator}}**, Maintenance mode |
| Entries a finished plan closed | **{{agent_ledger_ax_curator}}**, Reconciliation mode |

Reading needs no permission — any agent holding `ledger_list_ax_feedback` can list the entries. Only a change to an entry goes through the custodian, which keeps deduplication, verification and the closing record in one pair of hands.

**Constraints**

- **Never change an AX entry yourself; name it in the plan for the Curator.**
