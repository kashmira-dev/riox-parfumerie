import Modal from '@/components/Modal';
import {
  BUSINESS_INFO,
  SL_DELIVERY_COLOMBO_GAMPAHA_LKR,
  SL_DELIVERY_OTHER_LKR,
  SL_FREE_SHIPPING_THRESHOLD_LKR,
  UAE_DELIVERY_FEE_AED,
  UAE_FREE_SHIPPING_THRESHOLD_AED,
} from '@/config/storeConfig';

export type LegalKey = 'privacy' | 'terms' | 'refunds' | 'shipping';

const CONTENT: Record<LegalKey, { title: string; body: string[] }> = {
  privacy: {
    title: 'Privacy Policy',
    body: [
      `RIOX FZE LLC ("${BUSINESS_INFO.brandName}") collects only the information required to process and fulfil your order: your name, mobile/WhatsApp number, delivery emirate or district, street address, and order items.`,
      `Order and contact details are stored securely and used solely for order fulfilment, delivery coordination, and customer support via WhatsApp or email (${BUSINESS_INFO.supportEmail}). We never sell or rent customer personal data to third-party marketers.`,
      'Payment card details are never stored on our servers — online card and installment payments in the UAE are processed directly through licensed payment providers (Ziina / Tabby) under their PCI-DSS and security standards.',
      `Sri Lanka orders are processed on a Cash on Delivery (COD) basis. You may request access, correction, or deletion of your order records at any time by contacting ${BUSINESS_INFO.supportEmail}.`,
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    body: [
      `By accessing the ${BUSINESS_INFO.brandName} storefront or placing an order, you agree to these Terms & Conditions. All orders are subject to fragrance availability, stock verification, and accurate delivery details.`,
      'All prices are displayed in AED for United Arab Emirates orders and LKR for Sri Lanka orders. In Sri Lanka, Cash on Delivery (COD) is the available payment method; in the UAE, supported online/card/installment/COD options apply at checkout.',
      'RIOX FZE LLC operates under Trade License No: 2621022392888, BC-889600, 26th Floor, Amber Gem Tower, Ajman, United Arab Emirates.',
      'We reserve the right to cancel or hold an order (with a full refund if already paid) in cases of pricing error, suspected fraud, unverified delivery details, or stock unavailability.',
    ],
  },
  refunds: {
    title: 'Refund & Return Policy',
    body: [
      'For hygiene, safety, and fragrance authenticity reasons, sealed fragrance cartons and discovery sets may be returned within 7 calendar days of delivery only if completely unopened, unsealed, and in original retail condition.',
      'If a flacon or parcel arrives damaged, leaking, or defective, notify us within 48 hours of delivery with clear photos of the bottle, outer box, and shipping label so we can arrange a replacement or refund.',
      'Approved refunds are returned to the original payment method (or via bank transfer for settled COD orders) within 5–10 working days after inspection.',
      `Return shipping costs for change-of-mind returns are covered by the customer; return or replacement shipping for damaged or incorrect items is covered by ${BUSINESS_INFO.brandName}.`,
    ],
  },
  shipping: {
    title: 'Shipping Policy',
    body: [
      `United Arab Emirates: flat AED ${UAE_DELIVERY_FEE_AED} delivery fee, complimentary on orders of AED ${UAE_FREE_SHIPPING_THRESHOLD_AED} or more. Dispatched from our Dubai operations within 24–48 business hours, with estimated delivery in 1–3 working days across all 7 Emirates.`,
      `Sri Lanka: Rs. ${SL_DELIVERY_COLOMBO_GAMPAHA_LKR} for Colombo and Gampaha, and Rs. ${SL_DELIVERY_OTHER_LKR} for all other districts, complimentary on orders of Rs. ${SL_FREE_SHIPPING_THRESHOLD_LKR.toLocaleString()} or more. Dispatched via domestic courier on Cash on Delivery (COD) with estimated delivery in 2–5 working days island-wide.`,
      'Because fragrances contain aromatic oils and alcohol/carrier components, parcels are packed with protective cushioning and handled carefully during transit.',
      'Estimated delivery windows may vary during public holidays, severe weather, or remote-area courier routing.',
    ],
  },
};

export default function LegalModal({
  openKey,
  onClose,
}: {
  openKey: LegalKey | null;
  onClose: () => void;
}) {
  const c = openKey ? CONTENT[openKey] : null;
  return (
    <Modal open={!!c} onClose={onClose} title={c?.title ?? ''}>
      <div className="space-y-4 text-sm leading-relaxed text-ivory/70">
        {c?.body.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </Modal>
  );
}