# Incident response runbook

## 1. Decide and contain

The incident lead records the first alert, request IDs, affected environment, and a UTC timeline. If credentials or tokens may be exposed, rotate `SESSION_SECRET`, platform secrets, database credentials, and deployment tokens; invalidate all sessions. Pause the affected endpoint or deployment if containment requires it. Do not destroy logs or restart systems before preserving the evidence needed to understand scope.

## 2. Preserve and assess

Export platform logs, CI run details, dependency/SBOM versions, and relevant request IDs into restricted storage. Avoid collecting unnecessary personal data. Determine whether the event affected confidentiality, integrity, or availability and which users/data categories were involved. Confirm whether the vulnerable version is present using the SBOM.

## 3. Eradicate and recover

Patch or roll back to a known-good checkpoint, run the security gate, restore into an isolated database if needed, and test authentication, authorization, wallet invariants, headers, and backups. Rotate secrets again if there is any doubt. Re-enable traffic gradually and monitor errors, rate-limit events, and suspicious object access.

## 4. Notify and learn

Use `security@campusmarket.cm` for responsible disclosure. Confirm applicable Cameroon and GDPR obligations with the responsible organization and counsel; follow the shortest applicable notification deadline. Inform affected users clearly when required. Within five business days, write the root cause, why existing controls missed it, the new regression test, owner, deadline, and follow-up review.

## Contacts and evidence

The release owner decides on rollback. The security owner leads triage. The operations owner controls platform secrets and restore. The privacy owner handles data subject and authority communication. Evidence includes the timeline, request IDs, safe logs, release/SBOM, affected dependency, containment decision, patch, test result, and communication record.
