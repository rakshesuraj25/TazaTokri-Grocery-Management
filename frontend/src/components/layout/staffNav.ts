import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  BarChart3,
  Bell,
  Bike,
  BookOpen,
  Calculator,
  CalendarDays,
  Carrot,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  DatabaseBackup,
  FolderTree,
  ImageIcon,
  IndianRupee,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  MessageSquareWarning,
  Mic,
  Monitor,
  Package,
  PackageX,
  PieChart,
  Plus,
  Scale,
  Settings,
  Share2,
  ShoppingBag,
  ShoppingBasket,
  ShoppingCart,
  Store,
  Tag,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import type { SectionTone } from '@/lib/sectionTone'

interface PageDef {
  to: string
  icon: LucideIcon
  labelKey: string
  /** Everyday words people may type to find the page, in all three languages. Never shown on screen. */
  words: string
  ownerOnly?: boolean
  /** The name for staff, where they can do only a part of what the owner does there. */
  staffLabelKey?: string
}

interface GroupDef {
  id: string
  headingKey: string
  icon: LucideIcon
  tone: SectionTone
  pages: PageDef[]
}

/**
 * The staff menu in the order of a shop day: open, sell, pack orders, then products, stock, buying, money and
 * the things needed less often. Each section has its own colour, also used on its pages.
 * Owner-only pages must match the owner-only routes in app/router.tsx.
 */
const GROUPS: GroupDef[] = [
  {
    id: 'today',
    headingKey: 'staff.groups.today',
    icon: CalendarDays,
    tone: 'turmeric',
    pages: [
      {
        to: '/staff/dashboard',
        icon: LayoutDashboard,
        labelKey: 'nav.dashboard',
        words: 'dashboard home overview today summary aaj आज आढावा सारांश मुख्य',
        ownerOnly: true,
      },
      {
        to: '/staff/quick-entry',
        icon: Mic,
        labelKey: 'quickEntry.title',
        staffLabelKey: 'quickEntry.titleStaff',
        words:
          'easy quick entry add stock maal came purchase set prices speak voice mic bhav daam सोपे पटकन माल आला स्टॉक भाव बोला आवाज आसान जल्दी माल आया दाम बोलें',
      },
    ],
  },
  {
    id: 'sell',
    headingKey: 'staff.groups.sell',
    icon: ShoppingCart,
    tone: 'leaf',
    pages: [
      {
        to: '/staff/sale',
        icon: ShoppingCart,
        labelKey: 'nav.sale',
        words: 'quick sale counter bill billing pos sell vikri bikri विक्री बिक्री बिल काउंटर',
      },
    ],
  },
  {
    id: 'orders',
    headingKey: 'staff.groups.orders',
    icon: Package,
    tone: 'water',
    pages: [
      {
        to: '/staff/orders',
        icon: Package,
        labelKey: 'nav.ordersStaff',
        words: 'orders online packing pack confirm ऑर्डर पॅकिंग पैकिंग',
      },
      {
        to: '/staff/riders',
        icon: Bike,
        labelKey: 'nav.ridersCod',
        words: 'riders delivery cod cash settle boy रायडर राइडर डिलिव्हरी डिलीवरी रोख',
      },
      {
        to: '/staff/complaints',
        icon: MessageSquareWarning,
        labelKey: 'nav.complaints',
        words: 'complaints refund problem takrar shikayat तक्रार शिकायत परतावा रिफंड',
      },
      {
        to: '/staff/customer-help',
        icon: LifeBuoy,
        labelKey: 'nav.customerHelp',
        words:
          'customer help forgot password code phone number check verify whatsapp पासवर्ड विसरले नंबर तपासा भूल गए मदत मदद',
      },
    ],
  },
  {
    id: 'products',
    headingKey: 'staff.groups.products',
    icon: Carrot,
    tone: 'tomato',
    pages: [
      {
        to: '/staff/catalog',
        icon: BookOpen,
        labelKey: 'nav.catalog',
        words:
          'catalog catalogue vegetables products items bhaji sabzi sabji कॅटलॉग कैटलॉग भाजी भाज्या सब्जी',
      },
      {
        to: '/staff/price-suggestions',
        icon: IndianRupee,
        labelKey: 'nav.dailyPrices',
        words:
          'suggest suggestion daily today ai city market price rate bhav सुचवा सुझाव आजचे भाव शहर',
        ownerOnly: true,
      },
      {
        to: '/staff/pricing',
        icon: Tag,
        labelKey: 'nav.pricing',
        words: 'pricing prices rates bhav dar daam kimat margin किंमत दर भाव दाम रेट',
        ownerOnly: true,
      },
      {
        to: '/display/prices',
        icon: Monitor,
        labelKey: 'staff.sidebar.priceBoard',
        words: 'rate board tv screen display phalak दर फलक भाव बोर्ड',
      },
      {
        to: '/staff/price-poster',
        icon: Share2,
        labelKey: 'nav.pricePoster',
        words:
          'poster whatsapp status share picture photo rates today bhav पोस्टर स्टेटस फोटो भाव शेअर दाम फ़ोटो',
      },
    ],
  },
  {
    id: 'stock',
    headingKey: 'staff.groups.stock',
    icon: Warehouse,
    tone: 'soil',
    pages: [
      {
        to: '/staff/stock',
        icon: Warehouse,
        labelKey: 'nav.stock',
        words:
          'stock inventory quantity wastage freshness low godown maal स्टॉक माल साठा नासाडी खराब गोदाम',
      },
      {
        to: '/staff/stock-count',
        icon: ClipboardCheck,
        labelKey: 'nav.stockCount',
        words:
          'count stock daily check shelf difference mojani ginti ginati मोजणी मोजा साठा गिनती गिनें स्टॉक',
      },
      {
        to: '/staff/inventory-insights',
        icon: TrendingUp,
        labelKey: 'nav.demandInsights',
        words: 'demand insights forecast trend fast slow magni maang मागणी मांग अंदाज',
        ownerOnly: true,
      },
    ],
  },
  {
    id: 'buy',
    headingKey: 'staff.groups.buy',
    icon: ShoppingBag,
    tone: 'brinjal',
    pages: [
      {
        to: '/staff/buy-list',
        icon: ClipboardList,
        labelKey: 'nav.buyList',
        words: 'buy list tomorrow shopping kharedi yadi kharid suchi खरेदी यादी खरीद सूची उद्या',
        ownerOnly: true,
      },
      {
        to: '/staff/mandi-prices',
        icon: Scale,
        labelKey: 'nav.mandiPrices',
        words: 'mandi apmc market yard wholesale rate bhav मंडी भाव बाजार',
        ownerOnly: true,
      },
      {
        to: '/staff/purchases',
        icon: ShoppingBag,
        labelKey: 'staff.purchase.purchasesTitle',
        words: 'purchases invoice supplier bill kharedi kharid खरेदी खरीद पावती',
      },
      {
        to: '/staff/suppliers',
        icon: Truck,
        labelKey: 'nav.suppliers',
        words:
          'suppliers farmers wholesale vendor udhari outstanding पुरवठादार शेतकरी व्यापारी किसान उधारी',
        ownerOnly: true,
      },
    ],
  },
  {
    id: 'money',
    headingKey: 'staff.groups.money',
    icon: Wallet,
    tone: 'leaf',
    pages: [
      {
        to: '/staff/cash-closing',
        icon: Calculator,
        labelKey: 'nav.cashClosing',
        words: 'cash closing tally drawer day end galla hisab rokh nakad रोख हिशोब हिसाब गल्ला नकद',
        ownerOnly: true,
      },
      {
        to: '/staff/payments',
        icon: CreditCard,
        labelKey: 'nav.payments',
        words: 'payments upi razorpay online refund paise देयके पेमेंट पैसे यूपीआय',
        ownerOnly: true,
      },
      {
        to: '/staff/reports',
        icon: BarChart3,
        labelKey: 'nav.businessReports',
        words: 'reports sales expense best selling ahval अहवाल रिपोर्ट',
        ownerOnly: true,
      },
      {
        to: '/staff/vegetable-profit',
        icon: PieChart,
        labelKey: 'nav.vegetableProfit',
        words: 'profit loss margin nafa munafa wastage नफा तोटा मुनाफा नुकसान',
        ownerOnly: true,
      },
      {
        to: '/staff/missed-sales',
        icon: PackageX,
        labelKey: 'nav.missedSales',
        words: 'missed lost cancelled short not packed हुकलेली छूटी रद्द',
        ownerOnly: true,
      },
    ],
  },
  {
    id: 'team',
    headingKey: 'staff.groups.team',
    icon: Users,
    tone: 'water',
    pages: [
      {
        to: '/staff/users',
        icon: Users,
        labelKey: 'nav.users',
        words: 'users staff team employee account password वापरकर्ते कर्मचारी उपयोगकर्ता',
        ownerOnly: true,
      },
      {
        to: '/staff/retention',
        icon: Megaphone,
        labelKey: 'nav.retentionPromos',
        words:
          'retention promos offers coupon discount customers regulars marketing ग्राहक ऑफर सूट कूपन छूट',
        ownerOnly: true,
      },
      {
        to: '/staff/notifications',
        icon: Bell,
        labelKey: 'nav.notifications',
        words: 'notifications whatsapp message सूचना मेसेज संदेश',
        ownerOnly: true,
      },
    ],
  },
  {
    id: 'admin',
    headingKey: 'staff.groups.admin',
    icon: Settings,
    tone: 'soil',
    pages: [
      {
        to: '/staff/settings',
        icon: Settings,
        labelKey: 'nav.storeSettings',
        words: 'settings delivery fee minimum order time open close loyalty points सेटिंग वेळ फी समय',
        ownerOnly: true,
      },
      {
        to: '/staff/backups',
        icon: DatabaseBackup,
        labelKey: 'nav.backups',
        words: 'backups restore download data बॅकअप बैकअप',
        ownerOnly: true,
      },
    ],
  },
]

/** Pages without their own menu line. The menu search finds them, and `under` keeps their parent line lit. */
const EXTRA_PAGES: (PageDef & { groupId?: string; under?: string })[] = [
  {
    to: '/staff/combos',
    icon: ShoppingBasket,
    labelKey: 'combos.staffTitle',
    words: 'combo packs basket offer कॉम्बो पॅक पैक',
    groupId: 'products',
    under: '/staff/catalog',
  },
  {
    to: '/staff/categories',
    icon: FolderTree,
    labelKey: 'staff.catalog.categories',
    words: 'categories groups types प्रकार श्रेणी',
    groupId: 'products',
    under: '/staff/catalog',
  },
  {
    to: '/staff/catalog/new',
    icon: Plus,
    labelKey: 'staff.catalog.addVeg',
    words: 'add new vegetable product navin नवीन भाजी जोडा नई सब्जी जोड़ें',
    groupId: 'products',
    under: '/staff/catalog',
  },
  {
    to: '/staff/catalog/images',
    icon: ImageIcon,
    labelKey: 'staff.products.tabImages',
    words: 'images photos pictures फोटो चित्र',
    groupId: 'products',
    under: '/staff/catalog',
    ownerOnly: true,
  },
  {
    to: '/staff/purchases/new',
    icon: Plus,
    labelKey: 'staff.purchase.newPurchase',
    words: 'record new purchase add invoice navin kharedi नवीन खरेदी नई खरीद',
    groupId: 'buy',
    under: '/staff/purchases',
  },
  {
    to: '/staff/price-effect',
    icon: TrendingUp,
    labelKey: 'nav.priceEffect',
    words:
      'price effect cheaper dearer raise lower sales bhav parinam भाव परिणाम विक्री दाम असर बिक्री',
    groupId: 'money',
    under: '/staff/vegetable-profit',
    ownerOnly: true,
  },
  {
    to: '/shop',
    icon: Store,
    labelKey: 'staff.sidebar.viewShop',
    words: 'store shop customer website dukan दुकान',
  },
]

export interface StaffPage {
  to: string
  icon: LucideIcon
  label: string
  group: string
  words: string
  /** The menu line to light up when this page is open. */
  under: string
}

export interface StaffNavGroup {
  id: string
  heading: string
  icon: LucideIcon
  tone: SectionTone
  pages: StaffPage[]
}

/** The menu this person may use, in their language: owner-only pages are left out for staff. */
export function useStaffNav(): { groups: StaffNavGroup[]; pages: StaffPage[] } {
  const { t } = useTranslation()
  const isOwner = Boolean(useAuthStore((s) => s.user?.roles.includes('OWNER')))

  return useMemo(() => {
    const allowed = (page: PageDef) => isOwner || !page.ownerOnly
    const toPage = (page: PageDef, group: string, under = page.to): StaffPage => ({
      to: page.to,
      icon: page.icon,
      label: t((!isOwner && page.staffLabelKey) || page.labelKey),
      group,
      words: page.words,
      under,
    })

    const groups = GROUPS.map(({ headingKey, pages, ...group }) => {
      const heading = t(headingKey)
      return {
        ...group,
        heading,
        pages: pages.filter(allowed).map((page) => toPage(page, heading)),
      }
    }).filter((group) => group.pages.length > 0)

    const extras = EXTRA_PAGES.filter(allowed).map((page) =>
      toPage(page, groups.find((group) => group.id === page.groupId)?.heading ?? '', page.under),
    )
    return { groups, pages: [...groups.flatMap((group) => group.pages), ...extras] }
  }, [isOwner, t])
}

/** The open page: the longest path that fits, so /staff/catalog/new is not taken for /staff/catalog. */
export function findOpenPage(pages: StaffPage[], pathname: string): StaffPage | undefined {
  return pages
    .filter((page) => pathname === page.to || pathname.startsWith(`${page.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0]
}

/** The section a page belongs to, found through the menu line that is lit for it. */
export function findGroup(groups: StaffNavGroup[], page?: StaffPage): StaffNavGroup | undefined {
  return page && groups.find((group) => group.pages.some((line) => line.to === page.under))
}

/** Same word with or without capitals, the nukta dot (ज़ = ज) or chandrabindu (ँ = ं). */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u093c]/g, '')
    .replace(/\u0901/g, '\u0902')
    .toLowerCase()
}

/** The first of the search words is the page's own name, so it counts like a word of its label. */
function matchScore(page: StaffPage, terms: string[]): number {
  const label = fold(page.label)
  const own = fold(page.words)
  const words = ` ${fold(page.group)} ${own}`
  let total = 0
  for (const term of terms) {
    if (label.startsWith(term)) total += 4
    else if (label.includes(` ${term}`) || own.startsWith(term)) total += 3
    else if (words.includes(` ${term}`)) total += 2
    else if (label.includes(term)) total += 1
    else return 0
  }
  return total
}

/** Pages that match every typed word, best match first. */
export function searchStaffPages(pages: StaffPage[], query: string): StaffPage[] {
  const terms = fold(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []
  return pages
    .map((page) => ({ page, score: matchScore(page, terms) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((hit) => hit.page)
}
