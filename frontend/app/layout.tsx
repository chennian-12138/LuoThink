import '@/styles/globals.css';
import { PropsWithChildren } from 'react';
import SupabaseProvider from './supabase-provider';
import { ThemeProvider } from './theme-provider';

export const dynamic = 'force-dynamic';

export default function RootLayout({
  // Layouts must accept a children prop.
  // This will be populated with nested layouts or pages
  children
}: PropsWithChildren) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <title>
          络思LuoThink - 基于AI的学术研究平台
        </title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* <!--  Social tags   --> */}
        <meta
          name="keywords"
          content="学术研究,AI助手,文献分析,络思,LuoThink,人工智能,学术研究工具"
        />
        <meta name="description" content="络思LuoThink是一个基于人工智能的学术研究平台，提供文献分析、智能对话和学术写作辅助功能。" />
        {/* <!-- Schema.org markup for Google+ --> */}
        <meta itemProp="name" content="络思LuoThink - 基于AI的学术研究平台" />
        <meta
          itemProp="description"
          content="络思LuoThink是一个基于人工智能的学术研究平台，提供文献分析、智能对话和学术写作辅助功能。"
        />
        <meta
          itemProp="image"
          content="/img/logo.png"
        />
        {/* <!-- Twitter Card data --> */}
        <meta name="twitter:card" content="product" />
        <meta
          name="twitter:title"
          content="络思LuoThink - 基于AI的学术研究平台"
        />
        <meta
          name="twitter:description"
          content="络思LuoThink是一个基于人工智能的学术研究平台，提供文献分析、智能对话和学术写作辅助功能。"
        />
        <meta
          name="twitter:image"
          content="/img/logo.png"
        />
        {/* <!-- Open Graph data --> */}
        <meta
          property="og:title"
          content="络思LuoThink - 基于AI的学术研究平台"
        />
        <meta property="og:type" content="product" />
        <meta property="og:url" content="https://luothink.com" />
        <meta
          property="og:image"
          content="/img/logo.png"
        />
        <meta
          property="og:description"
          content="络思LuoThink是一个基于人工智能的学术研究平台，提供文献分析、智能对话和学术写作辅助功能。"
        />
        <meta
          property="og:site_name"
          content="络思LuoThink"
        />
        <link rel="canonical" href="https://luothink.com" />
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body id={'root'} className="loading bg-white">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <SupabaseProvider>
            {/* @ts-ignore */}
            <main id="skip">{children}</main>
          </SupabaseProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
