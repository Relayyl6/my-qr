import type { Metadata } from 'next';
import ContactExperience from '@/components/contact/ContactExperience';

export const metadata: Metadata = {
  title: 'Contact · DynamicQR',
  description:
    'Get in touch with the DynamicQR team for support, custom domains, enterprise QR rollouts, and API partnerships.',
};

export default function ContactPage() {
  return <ContactExperience />;
}
