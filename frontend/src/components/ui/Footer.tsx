import { Link } from 'react-router-dom';
import { BrandMark } from './Navbar';

const groups = [
  { title: 'Product', links: [['/', 'Send & receive'], ['/how-it-works', 'How it works'], ['/security', 'Security']] },
  { title: 'Help', links: [['/faq', 'FAQ'], ['/support', 'Support'], ['/report-abuse', 'Report abuse']] },
  { title: 'Legal', links: [['/privacy', 'Privacy'], ['/terms', 'Terms']] },
];

const currentYear = new Date().getFullYear();

export function Footer() {
  return <footer className="border-t border-[#DCE3EF] dark:border-[#2A354C] mt-auto">
    <div className="site-width px-4 sm:px-8 py-10">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
        <div className="col-span-2 space-y-3">
          <Link to="/" className="inline-flex items-center gap-2.5 font-bold text-xl tracking-tight text-[#182238] dark:text-[#F1F4FA]">
            <span className="transfer-mark"><BrandMark size={19} /></span> WindowsDrop
          </Link>
          <p className="text-sm text-[#526079] dark:text-[#A4B0C8] max-w-xs">Share files and folders across devices using a temporary one-time transfer code.</p>
        </div>
        {groups.map(group => <div key={group.title} className="space-y-3">
          <h2 className="text-sm font-semibold">{group.title}</h2>
          <ul className="space-y-2 text-sm text-[#526079] dark:text-[#A4B0C8]">
            {group.links.map(([to, label]) => <li key={to}><Link className="hover:underline" to={to}>{label}</Link></li>)}
          </ul>
        </div>)}
      </div>
      <p className="mt-8 pt-5 border-t border-[#DCE3EF] dark:border-[#2A354C] text-xs text-[#526079] dark:text-[#A4B0C8]">© {currentYear} WindowsDrop</p>
    </div>
  </footer>;
}
