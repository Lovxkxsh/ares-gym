
import { FaWhatsapp } from 'react-icons/fa';

// WhatsApp business number
const WHATSAPP_NUMBER = '919814225665';

function WhatsAppButton({ stacked = false }) {
  return (
    <a
      className={`whatsapp-button${stacked ? ' whatsapp-button--stacked' : ''}`}
      href={`https://wa.me/${WHATSAPP_NUMBER}?text=Ares%20Premium%20Fitness%20enquiry`}
      target="_blank"
      rel="noreferrer"
      aria-label="WhatsApp Enquiry"
    >
      <FaWhatsapp
        size={16}
        aria-hidden="true"
      />

      <span>WhatsApp Enquiry</span>
    </a>
  );
}

export default WhatsAppButton;
