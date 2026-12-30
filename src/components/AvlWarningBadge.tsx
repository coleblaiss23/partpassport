/** @deprecated Use @/components/certificates/AvlWarningBadge */
export function AvlWarningBadge({ className = "" }: { className?: string }) {
 return (
 <span
 className={`inline-flex items-center border border-[#B45309] bg-pp-warn-bg px-2 py-0.5 text-xs font-medium text-pp-amber ${className}`}
 >
 AVL review required
 </span>
 );
}
