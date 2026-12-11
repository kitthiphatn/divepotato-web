// Payment-method badges for the footer, drawn here (no image files or icon library). Which ones
// show follows the methods ticked in the backoffice (Booking settings `payMethods`):
// card → Visa, Mastercard, JCB · promptpay → Thai QR / PromptPay · transfer → bank transfer.

type Props = { methods: string[]; labels: Record<string, string> }

const Card = ({ children, label }: { children: React.ReactNode; label: string }) => (
  <li className="pl" role="img" aria-label={label} title={label}>
    <svg viewBox="0 0 48 32" aria-hidden="true">
      <rect width="48" height="32" rx="5" fill="#fff" />
      {children}
    </svg>
  </li>
)

export function PayLogos({ methods, labels }: Props) {
  const has = (m: string) => methods.includes(m)
  return (
    <ul className="fpay plogos">
      {has('card') && (
        <>
          <Card label="Visa">
            <text
              x="24"
              y="21"
              textAnchor="middle"
              fontFamily="Arial, Helvetica, sans-serif"
              fontSize="14"
              fontWeight="900"
              fontStyle="italic"
              fill="#1a1f71"
              letterSpacing="-0.5"
            >
              VISA
            </text>
          </Card>
          <Card label="Mastercard">
            <circle cx="19.5" cy="16" r="8.5" fill="#eb001b" />
            <circle cx="28.5" cy="16" r="8.5" fill="#f79e1b" />
            <path d="M24 8.8a8.5 8.5 0 0 1 0 14.4 8.5 8.5 0 0 1 0-14.4Z" fill="#ff5f00" />
          </Card>
          <Card label="JCB">
            <rect x="9" y="7" width="9.5" height="18" rx="3" fill="#0e4c96" />
            <rect x="19.25" y="7" width="9.5" height="18" rx="3" fill="#e21836" />
            <rect x="29.5" y="7" width="9.5" height="18" rx="3" fill="#007b40" />
            <g
              fontFamily="Arial, Helvetica, sans-serif"
              fontSize="9"
              fontWeight="700"
              fill="#fff"
              textAnchor="middle"
            >
              <text x="13.75" y="19.5">
                J
              </text>
              <text x="24" y="19.5">
                C
              </text>
              <text x="34.25" y="19.5">
                B
              </text>
            </g>
          </Card>
        </>
      )}
      {has('promptpay') && (
        <li className="pl wide" role="img" aria-label={labels.promptpay} title={labels.promptpay}>
          <svg viewBox="0 0 84 32" aria-hidden="true">
            <rect width="84" height="32" rx="5" fill="#fff" />
            <rect x="5" y="5" width="22" height="22" rx="3" fill="#113566" />
            <g fill="#fff">
              <path d="M8 8h6v6H8Zm1.5 1.5v3h3v-3ZM18 8h6v6h-6Zm1.5 1.5v3h3v-3ZM8 18h6v6H8Zm1.5 1.5v3h3v-3Z" />
              <path d="M18 18h2v2h-2Zm4 0h2v2h-2Zm-2 2h2v2h-2Zm-2 2h2v2h-2Zm4 0h2v2h-2Z" />
            </g>
            <g fontFamily="Arial, Helvetica, sans-serif" fontWeight="700">
              <text x="31" y="14" fontSize="7.5" fill="#113566">
                THAI QR
              </text>
              <text x="31" y="24.5" fontSize="9.5" fill="#1b9ad6">
                PromptPay
              </text>
            </g>
          </svg>
        </li>
      )}
      {has('transfer') && (
        <li className="pl bank" title={labels.transfer}>
          <svg
            viewBox="0 0 32 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12.5 16 6l11 6.5Z" />
            <path d="M8 15.5v8M13.3 15.5v8M18.7 15.5v8M24 15.5v8M5 26h22" />
          </svg>
          <span>{labels.transferShort}</span>
        </li>
      )}
    </ul>
  )
}
