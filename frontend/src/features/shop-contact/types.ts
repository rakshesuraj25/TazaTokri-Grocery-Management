/** What the owner wants customers to see. Every part may still be empty. */
export interface ShopContact {
  legalName: string | null
  address: string | null
  phone: string | null
  whatsapp: string | null
  email: string | null
  complaintsName: string | null
}
