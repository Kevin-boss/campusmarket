# Data inventory and privacy notes

This is a design aid, not legal advice. Confirm current Cameroon requirements and any GDPR applicability with qualified counsel.

| Field | Purpose | Legal basis/choice | Retention | Protection |
| --- | --- | --- | --- | --- |
| Name and email | Account identity and order communication. | Account contract/consent. | While account exists, then deletion workflow. | Access-controlled user record; email not logged. |
| Phone | Optional seller/buyer contact. | Explicit optional profile choice. | While account exists; erase on request. | AES-256-GCM encrypted at rest; never in logs. |
| Password hash | Authentication. | Account security necessity. | While account exists; revoke on deletion. | bcrypt hash; never reversible or returned. |
| Wallet balance | Demo checkout invariant. | User-requested wallet simulation. | While account/order records exist. | Server-only field; atomic domain update. |
| Orders and listing IDs | Fulfilment, dispute support, accounting. | Transactional necessity. | Define policy before production; minimum required period. | Object-level authorization; resource serialization. |
| Request ID and safe audit event | Security operations and incident correlation. | Security interest/obligation. | Short operational retention, e.g. 90 days. | No body, password, token, or phone; access-controlled logs. |

Users should be able to request access, correction, export, and deletion. A production adapter should implement an asynchronous deletion workflow that preserves only legally required transactional records and pseudonymizes them. The application should publish a privacy notice describing purpose, retention, contacts, and rights. Breach response must follow the shortest applicable notification deadline.
