## Packages
framer-motion | Smooth animations for tabs and lists
clsx | Utility for constructing className strings conditionally
tailwind-merge | Utility for merging Tailwind classes efficiently

## Notes
- Monetary values are stored in cents in the backend (integer).
- Frontend must convert cents to dollars for display ($10.99) and dollars to cents for API requests.
- "Tax" and "Service Fee" are receipt-level fields.
- "Tip" is a person-level percentage.
