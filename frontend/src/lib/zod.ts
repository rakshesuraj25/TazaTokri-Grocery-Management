import { z } from 'zod'

// The Content-Security-Policy forbids eval; tell Zod not to probe for it on every page.
z.config({ jitless: true })

/** Import `z` from here, not from 'zod': then only pages with a form load it, already set up. */
export { z }
