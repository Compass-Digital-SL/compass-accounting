// The one place to edit business details. Leave a value empty until the firm confirms it:
// the site then says "To be added" instead of showing a made-up detail.
export const site = {
  name: 'Compass Accounting',
  tagline: 'Clarity behind every number.',
  description: 'Bookkeeping, payroll, financial statements, tax and management reporting, explained in plain language for businesses in Sri Lanka.',

  contact: {
    email: '',      // hello@example.com
    phone: '',      // +94 00 000 0000
    whatsapp: '',   // digits only with country code; the WhatsApp row is hidden while empty
    address: '',    // only a verified office address
    hours: '',      // only confirmed business hours
  },

  // Full https address of an existing client portal. "Client login" appears in the header, menu and footer only when this is set.
  portalUrl: '',

  // Where the consultation form sends its JSON. Set PUBLIC_FORM_ENDPOINT in Vercel and redeploy. Empty = demonstration mode.
  formEndpoint: (import.meta.env.PUBLIC_FORM_ENDPOINT ?? '') as string,

  // Set to false once every item marked as a draft has been confirmed by the firm.
  showDraftNotes: true,
};

export const nav = [
  { label: 'Who we help', href: '/who-we-help/' },
  { label: 'About', href: '/about/' },
  { label: 'Insights', href: '/insights/' },
  { label: 'Contact', href: '/contact/' },
];
