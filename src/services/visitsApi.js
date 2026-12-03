// The visitor counter behind the footer's «Сьогодні на сайті».
//
// One call per page load: the server counts the distinct visitors it has seen
// since midnight and answers with the number. Nothing is stored in the browser —
// the count is the server's, so two tabs and two devices show the same figure.

import { sessionRequest } from './sessionClient.js'

/** Register this visit and read today's visitor count. */
export const pingVisit = () => sessionRequest('/visits/ping', { method: 'POST', body: {} })
