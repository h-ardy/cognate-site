// How the Pricing page behaves.
//   open: false  waitlist. No sign-in, no checkout, nothing to pay. The state until there is an app to download.
//   open: true   sign-in and checkout. Needs the account server (cognate/backend) at `api`.
// Opening this alone can't take money: the server has its own switch and refuses until that is on too.
window.COGNATE_SHOP = { open: false, api: '' };
