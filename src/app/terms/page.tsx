import Legal from "@/components/Legal";

const CO = process.env.NEXT_PUBLIC_COMPANY_NAME || "SerialAV";
const EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export const metadata = { title: "Terms of Service | SerialAV" };

export default function TermsPage() {
  return (
    <Legal
      title="Terms of Service"
      updated="October 2026"
      sections={[
        {
          h: "The service",
          p: [
            `${CO} ("we", "us") provides software that records signed lifecycle events for aircraft parts and reviews part release certificates (such as FAA Form 8130-3 and EASA Form 1) for missing or inconsistent information. By creating an account, connecting an organization, or using the service, you agree to these terms.`,
          ],
        },
        {
          h: "Not an airworthiness determination",
          p: [
            "The service checks whether records are consistent. It does not determine whether a part is airworthy, eligible for installation, genuine, or compliant with any regulation. Only appropriately authorized and certificated persons can make those decisions. Never rely on the service in place of required inspections, approvals, or your own quality procedures.",
          ],
        },
        {
          h: "AI-assisted analysis",
          p: [
            "Certificate analysis uses automated and AI-based tools that can be wrong or incomplete. Findings are prompts for human review, not proof of fraud or of correctness. You are responsible for reviewing the original documents. Safety-data matching covers only the sources we have imported, is not exhaustive, and a lack of matches does not mean a part is unaffected.",
          ],
        },
        {
          h: "Accounts, keys, and authority",
          p: [
            "You must have authority to act for the organization you register. You are responsible for activity under your account and for keeping API keys, session credentials, and signing keys secure. Private signing keys are generated and used in your browser vault and are not stored on our servers. Tell us promptly if a key or account may be compromised.",
          ],
        },
        {
          h: "Public registry",
          p: [
            "Anyone who knows a part number and serial number can look up that part's registry history, including event types, dates, the recording organization, and any attached safety-data matches. Do not enter confidential, personal, or controlled data into part records or event notes.",
          ],
        },
        {
          h: "Acceptable use",
          p: [
            "Do not submit forged, altered, or unlawfully obtained documents; attempt to bypass usage limits or security controls; interfere with the service; scrape or overload public verification endpoints beyond fair use; or use the service to violate any law or third-party right.",
          ],
        },
        {
          h: "Plans, limits, and billing",
          p: [
            "Each plan includes monthly usage allowances and feature limits described on our pricing page. Paid plans are billed through our payment processor (Stripe) and renew until cancelled. Trial periods, if offered, require a payment method and convert to paid billing unless cancelled before the trial ends. Fees are non-refundable except where required by law. We may change pricing or plan limits with advance notice posted on the pricing page or sent to your account contact.",
          ],
        },
        {
          h: "Your data",
          p: [
            "You keep ownership of the data you submit. You grant us the rights needed to operate the service, including displaying registry records publicly as described above. We may use de-identified and aggregated data to improve the service, including fraud-detection and quality features.",
            "If your organization opts in to field-correction learning, you also grant us permission to store field name, original value, corrected value, document type, and document hash (not the document file) so we can improve certificate reading accuracy. You can turn that setting off at any time; signed part history is never rewritten by corrections.",
          ],
        },
        {
          h: "Availability and disclaimers",
          p: [
            'The service is provided "as is" and "as available" without warranties of any kind, to the extent permitted by law. We do not guarantee uninterrupted or error-free operation, complete safety-data coverage, or that automated extraction will catch every defect in a certificate.',
          ],
        },
        {
          h: "Limitation of liability",
          p: [
            "To the extent permitted by law, we are not liable for indirect, incidental, special, consequential, or punitive damages, or for losses arising from parts inspected, installed, sold, quarantined, or rejected based on the service — including AOG delay, scrap, or regulatory action. Our total liability for any claim relating to the service is limited to the fees you paid us for the service in the 12 months before the claim.",
          ],
        },
        {
          h: "Suspension and termination",
          p: [
            "You may stop using the service at any time and may delete your organization from Billing where that control is available. We may suspend or end access for violations of these terms, non-payment, abuse of rate limits, or risk to other users. Signed records that are part of another organization's part history may be retained to preserve the integrity of that history.",
          ],
        },
        {
          h: "Governing law",
          p: [
            `These terms are governed by the laws of the jurisdiction where ${CO} is organized, without regard to conflict-of-law rules, unless counsel for ${CO} designates otherwise in a signed order form or amendment. Venue for disputes will be the courts of that jurisdiction, except where mandatory consumer or aviation rules require otherwise. Counsel must confirm governing law and venue before these drafts are treated as final.`,
          ],
        },
        {
          h: "Changes and contact",
          p: [
            "We may update these terms and will post the new date above. Continued use after the update means you accept the changes, except where applicable law requires a different process.",
            EMAIL
              ? `Questions: ${EMAIL}`
              : "Set NEXT_PUBLIC_CONTACT_EMAIL so a support address appears here.",
          ],
        },
      ]}
    />
  );
}
