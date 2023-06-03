import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata={title:'Ticketdesk — Progression',description:'Verified polyglot engineering studio'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>;}
