import Legal from "@/components/Legal";

const CO = process.env.NEXT_PUBLIC_COMPANY_NAME || "SerialAV";
const EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export const metadata = { title: "Privacy Policy | SerialAV" };

export default function PrivacyPage() {
  return (
    <Legal
      title="Privacy Policy"
      updated="October 2026"
      sections={[
        {
          h: "Who we are",
          p: [
            `${CO} operates SerialAV. This policy describes how we collect, use, and share information when you use the website, dashboard, APIs, and public registry.`,
          ],
        },
        {
          h: "What we collect",
          p: [
            "Account and organization details (name, work contact information, and FAA/EASA certificate numbers if you provide them); part records and lifecycle events you create; results of certificate checks (extracted fields, findings, and file hashes); contact details you submit when requesting access; billing identifiers from our payment processor; and basic technical data such as IP address, user agent, and request logs used for security and rate limiting.",
          ],
        },
        {
          h: "Certificates and AI processing",
          p: [
            "When you run a certificate check, the PDF is processed to extract fields and findings. We do not retain the PDF itself afterward — only extracted fields, findings, the file name, and a SHA-256 hash so you can prove which document was checked. Analysis may use a third-party AI provider (currently Anthropic) as a sub-processor over an encrypted connection. Certificate content sent for analysis is used to operate the check, not to sell personal data.",
          ],
        },
        {
          h: "Optional field-correction learning",
          p: [
            "Organizations can opt in (default off) to let SerialAV use field corrections to improve certificate reading. When that setting is on and someone corrects a value before recording a part, we store only the field name, the original value, the corrected value, the document type, a reader/model identifier, a confidence hint, a timestamp, and the document's SHA-256 hash. The PDF or image itself is never kept for this purpose. Turning the setting off still lets your team correct values on your own records; nothing is added to the correction dataset.",
          ],
        },
        {
          h: "Logbook and document uploads",
          p: [
            "Logbook, invoice, and other document uploads on plans that include that feature are stored in private object storage belonging to your organization. They remain private to your organization until you delete the file or delete the organization.",
          ],
        },
        {
          h: "Public registry",
          p: [
            "Part registry pages are public by design. Anyone who knows a part number and serial number can see that part's history, including the organizations that recorded events and any safety-data matches. Your certificate check reports are private unless you share a report or auditor link.",
          ],
        },
        {
          h: "How we use information",
          p: [
            "To operate and secure the service, provide support, process payments, prevent abuse, meet legal obligations, send transactional email (such as magic-link login), and improve the service, including with de-identified, aggregated data.",
          ],
        },
        {
          h: "Service providers and subprocessors",
          p: [
            "We use providers for hosting and database, object storage, payment processing (Stripe), email delivery (when configured), rate limiting, error monitoring (when configured), and AI analysis (Anthropic or a successor). They process data on our behalf under their terms and security practices. We do not sell your personal information.",
          ],
        },
        {
          h: "International transfers",
          p: [
            "We and our providers may process data in the United States and other countries where those providers operate. If you access the service from outside those locations, you understand that information may be transferred to jurisdictions with different data-protection rules. Counsel should confirm transfer mechanisms (such as standard contractual clauses) appropriate to your customer base before you treat this draft as final.",
          ],
        },
        {
          h: "Security",
          p: [
            "Data is transmitted over encrypted connections. Access is limited to authorized personnel and systems. Signing private keys are held in the browser vault and are not stored on our servers. No system is perfectly secure — keep credentials safe and report suspected problems immediately.",
          ],
        },
        {
          h: "Retention",
          p: [
            "We keep account data while your account is active and as needed for legal and business purposes. Signed part events form a tamper-evident chain that other organizations may rely on, so they may be retained after an account closes to keep that history intact. Uploaded documents are kept until you delete them or delete the organization. We can delete or anonymize other personal data on request, subject to those limits and applicable law.",
          ],
        },
        {
          h: "Your choices",
          p: [
            "You can ask to access, correct, or delete your personal information, subject to the retention limits above and applicable law. You can lock or clear your browser vault locally. Organization deletion is available from Billing where enabled.",
          ],
        },
        {
          h: "Contact",
          p: [
            EMAIL
              ? `Privacy questions: ${EMAIL}`
              : "Set NEXT_PUBLIC_CONTACT_EMAIL so a privacy contact appears here.",
          ],
        },
      ]}
    />
  );
}
