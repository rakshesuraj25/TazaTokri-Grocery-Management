/**
 * The server answers in English. Every sentence a customer, a rider or the staff can meet has its own text in the
 * language files, under "server". A sentence that is not here is shown as the server said it.
 * A named group, such as (?<amount>…), fills {{amount}} in the text.
 */
const SERVER_WORDS: [RegExp, string][] = [
  // for everybody
  [/^Network error$/, 'errors.network'],
  [/^HTTP 50[234]$/, 'server.waking'],
  [/^HTTP 5\d\d$|^An unexpected server error occurred/, 'errors.serverError'],
  [/^Too many requests\./, 'server.tooManyTries'],
  [/^Request timed out$/, 'server.waking'],
  [/^Authentication required$|^HTTP 401$/, 'errors.unauthorized'],
  [/^You do not have permission$|^Access denied$|^Forbidden$|^HTTP 403$/, 'errors.forbidden'],
  [/^Validation failed$|^Malformed JSON|^Invalid value for|^Missing required/, 'server.badForm'],
  [/^Resource not found$|^HTTP 404$/, 'errors.notFound'],
  [/^Data conflicts with existing records$/, 'server.alreadySaved'],
  [/^This photo is too big\./, 'server.photoTooBig'],
  [/Only authentic JPEG, PNG, and WebP/, 'server.photoKind'],

  // ordering
  [/^Only (?<left>[\d.]+) (?<unit>\w+) of (?<name>.+) in stock$/, 'server.onlyLeft'],
  [/^(?<name>.+) in (?<combo>.+) is not available today$/, 'server.notInCombo'],
  [/^(?<name>.+) is not available today$/, 'server.notToday'],
  [/^Invalid selling option for (?<name>.+)$/, 'server.packGone'],
  [/^Store is currently paused/, 'server.shopPaused'],
  [/^Address not found$/, 'server.addressGone'],
  [/valid 6-digit Indian PIN code$/, 'server.pinCode'],
  [/^Order must contain at least one item/, 'server.emptyOrder'],
  [/^Minimum order is Rs (?<amount>[\d.]+)$/, 'server.minimumOrder'],
  [
    /^Until your first delivery, cash orders can be up to ₹(?<amount>[\d.,]+)\./,
    'server.firstCashLimit',
  ],
  [/^Delivery instructions cannot be modified/, 'server.noteTooLate'],
  [/^Order cannot be cancelled when it is/, 'server.cancelTooLate'],
  [
    /^(Order|Delivery) is [A-Z_]+, expected|^Order is [A-Z_]+, payment not needed$/,
    'server.orderMoved',
  ],
  [/^Delivery attempt is not active$|^Order is already DELIVERED$/, 'server.orderMoved'],

  // offers and points
  [/^Invalid promo code/, 'server.promoWrong'],
  [/^Minimum order of Rs (?<amount>[\d.]+) required for this promo code$/, 'server.promoMinimum'],
  [/^You have already used this promo code$/, 'server.promoUsed'],
  [
    /^Promo code (has expired|is currently disabled|is not active yet|usage limit has been reached)$/,
    'server.promoOver',
  ],
  [/^Insufficient loyalty points balance$/, 'server.pointsShort'],
  [/^Minimum (?<points>\d+) points required to redeem$/, 'server.pointsMinimum'],
  [/^Maximum (?<points>\d+) points can be redeemed per order$/, 'server.pointsMaximum'],
  [/^Loyalty discount cannot exceed/, 'server.pointsTooMany'],

  // paying
  [/^Payment provider error/, 'server.paymentCompany'],
  [/^Online payment is not (available|configured)/, 'server.noOnlinePayment'],
  [/^Invalid payment signature$|^Unknown payment$/, 'server.paymentUnclear'],
  [/^Amount due is Rs (?<amount>[\d.]+)$/, 'server.amountDue'],
  [/^Collect Rs (?<amount>[\d.]+) and send the payment method and amount$/, 'server.amountDue'],
  [/^Enter the UPI transaction reference$/, 'server.upiNumber'],
  [/^Cash pending is Rs (?<amount>[\d.]+), not Rs (?<received>[\d.]+)$/, 'server.cashDiffers'],
  [/^No cash pending from this person$/, 'server.noCashLeft'],

  // the customer's code at the door
  [/^A delivery code is available once your order is out for delivery$/, 'server.codeNotYet'],
  [/^Incorrect delivery OTP\. (?<left>\d+) attempt/, 'server.codeWrong'],
  [/^Incorrect OTP\. Maximum attempts|^Maximum OTP verification attempts/, 'server.codeLocked'],
  [/^Delivery OTP has expired|^No active OTP found/, 'server.codeOld'],
  [/^Delivery (OTP )?is already verified|^Delivery OTP is already verified/, 'server.codeDone'],
  [/^Enter the customer's delivery code/, 'server.codeNeeded'],
  [/^A detailed override reason/, 'server.longerReason'],
  [/^Proof of delivery (photograph|image file) is required/, 'server.photoNeeded'],
  [/^Failure reason is required$|^A reason is required$/, 'server.reasonNeeded'],
  [/^Not an active delivery person$/, 'server.riderOff'],

  // packing
  [
    /^(?<name>.+): packed weight is too far above the ordered (?<kg>[\d.]+)$/,
    'server.packedTooMuch',
  ],
  [/^Nothing to pack\./, 'server.nothingPacked'],
  [/^Give the packed weight of every item|^Missing weight for/, 'server.weighAll'],
  [/^(?<name>.+) was replaced by another vegetable\./, 'server.wasReplaced'],
  [/^The customer did not allow a replacement\./, 'server.noReplacement'],
  [/^This item is already replaced$/, 'server.replacedAlready'],
  [/^The order already has this vegetable\./, 'server.inOrderAlready'],

  // a problem with an order
  [/^Problems must be reported within 24 hours/, 'server.reportTooLate'],
  [/^A problem has already been reported/, 'server.reportedAlready'],
  [/^Describe the problem in 10 to 500/, 'server.describeMore'],
  [/^A photo of the problem is required$/, 'server.problemPhoto'],
  [/^Choose at least one item$/, 'server.chooseItem'],

  // the counter
  [/^No price set for (?<name>.+)$|^(?<named>.+) has no price$/, 'server.noPrice'],
  [/^Bill #(?<bill>\d+) is already cancelled$/, 'server.billCancelled'],
  [/^Only today's bills can be cancelled$/, 'server.billOld'],
  [/^Today's cash is already closed/, 'server.cashClosed'],
  [/^Write why the bill is cancelled$/, 'server.reasonNeeded'],

  // the account
  [/^Invalid (phone|credentials)/i, 'server.wrongLogin'],
  [/^Phone already registered$/, 'errors.phoneTaken'],
  [/^New mobile number must be different/, 'errors.samePhone'],
  [/^This code is wrong or too old|^Invalid verification code$/, 'errors.wrongCode'],
  [/^Current password is incorrect/, 'errors.wrongCurrentPassword'],
  [/^New password must be different/, 'server.samePassword'],
  [/^Please ask the shop owner to change your name$/, 'server.askOwnerName'],
  [/^Please ask the shop owner to close your account$/, 'server.askOwnerClose'],
  [/^Please type DELETE/, 'server.typeDelete'],
]

type Translate = (key: string, values: Record<string, string>) => string

/** The sentence in the reader's language; null when the app has no own text for it. */
export function serverWords(sentence: string, t: Translate): string | null {
  for (const [pattern, key] of SERVER_WORDS) {
    const found = pattern.exec(sentence)
    if (!found) continue
    const values = Object.fromEntries(
      Object.entries(found.groups ?? {}).filter((pair): pair is [string, string] =>
        Boolean(pair[1]),
      ),
    )
    if (values.named) values.name = values.named
    for (const money of ['amount', 'received']) {
      if (values[money]) values[money] = values[money].replace(/\.00$/, '')
    }
    return t(key, values)
  }
  return null
}

export const SERVER_WORD_KEYS = [...new Set(SERVER_WORDS.map(([, key]) => key))]
