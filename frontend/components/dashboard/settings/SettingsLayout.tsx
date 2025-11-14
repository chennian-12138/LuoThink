'use client';

import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { User } from '@supabase/supabase-js';
import { Database } from '@/types/types_db';
import { 
  UserOutlined, 
  SecurityScanOutlined, 
  NotificationOutlined, 
  HistoryOutlined, 
  LockOutlined
} from '@ant-design/icons';
import { Settings, ChevronRight } from 'lucide-react';
import ProfileTab from './ProfileTab';
import HistoryTab from './HistoryTab';
import { Card as SettingsCard } from '@/components/ui/card';

type Subscription = Database['public']['Tables']['subscriptions']['Row'];
type Product = Database['public']['Tables']['products']['Row'];
type Price = Database['public']['Tables']['prices']['Row'];
interface ProductWithPrices extends Product {
  prices: Price[];
}
interface PriceWithProduct extends Price {
  products: Product | null;
}
interface SubscriptionWithProduct extends Subscription {
  prices: PriceWithProduct | null;
}

interface Props {
  user: User | null | undefined;
  products: ProductWithPrices[];
  subscription: SubscriptionWithProduct | null;
  userDetails: { [x: string]: any } | null;
}

export default function SettingsLayout(props: Props) {
  const [activeTab, setActiveTab] = useState('profile');

  const menuItems = [
    { 
      key: 'profile', 
      label: '个人资料', 
      icon: <UserOutlined />,
      description: '管理您的基本信息和头像'
    },
    { 
      key: 'security', 
      label: '账户安全', 
      icon: <SecurityScanOutlined />,
      description: '密码、两步验证等安全设置'
    },
    { 
      key: 'notifications', 
      label: '通知设置', 
      icon: <NotificationOutlined />,
      description: '管理邮件、推送等通知偏好'
    },
    { 
      key: 'history', 
      label: '历史记录', 
      icon: <HistoryOutlined />,
      description: '查看和管理您的对话历史'
    },
    { 
      key: 'privacy', 
      label: '隐私设置', 
      icon: <LockOutlined />,
      description: '控制您的隐私和数据设置'
    },
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'profile':
        return <ProfileTab user={props.user} userDetails={props.userDetails} />;
      case 'history':
        return <HistoryTab />;
      case 'security':
        return (
          <div className="p-8">
            <div className="text-center py-16">
              <div className="text-8xl mb-6">🔒</div>
              <h3 className="text-2xl font-bold mb-4">账户安全</h3>
              <p className="text-zinc-500 dark:text-zinc-400 text-lg mb-8">
                安全设置功能正在开发中，敬请期待...
              </p>
              <div className="flex justify-center gap-4">
                <SettingsCard className="p-6 max-w-sm">
                  <h4 className="font-semibold mb-2">即将推出</h4>
                  <ul className="text-sm text-zinc-600 dark:text-zinc-400 space-y-1">
                    <li>• 密码强度检测</li>
                    <li>• 两步验证</li>
                    <li>• 登录历史查看</li>
                  </ul>
                </SettingsCard>
              </div>
            </div>
          </div>
        );
      case 'notifications':
        return (
          <div className="p-8">
            <div className="text-center py-16">
              <div className="text-8xl mb-6">🔔</div>
              <h3 className="text-2xl font-bold mb-4">通知设置</h3>
              <p className="text-zinc-500 dark:text-zinc-400 text-lg mb-8">
                通知偏好设置功能正在开发中，敬请期待...
              </p>
              <div className="flex justify-center gap-4">
                <SettingsCard className="p-6 max-w-sm">
                  <h4 className="font-semibold mb-2">即将推出</h4>
                  <ul className="text-sm text-zinc-600 dark:text-zinc-400 space-y-1">
                    <li>• 邮件通知设置</li>
                    <li>• 推送通知管理</li>
                    <li>• 消息提醒偏好</li>
                  </ul>
                </SettingsCard>
              </div>
            </div>
          </div>
        );
      case 'privacy':
        return (
          <div className="p-8">
            <div className="text-center py-16">
              <div className="text-8xl mb-6">👤</div>
              <h3 className="text-2xl font-bold mb-4">隐私设置</h3>
              <p className="text-zinc-500 dark:text-zinc-400 text-lg mb-8">
                隐私保护功能正在开发中，敬请期待...
              </p>
              <div className="flex justify-center gap-4">
                <SettingsCard className="p-6 max-w-sm">
                  <h4 className="font-semibold mb-2">即将推出</h4>
                  <ul className="text-sm text-zinc-600 dark:text-zinc-400 space-y-1">
                    <li>• 数据导出</li>
                    <li>• 隐私权限管理</li>
                    <li>• 账户删除</li>
                  </ul>
                </SettingsCard>
              </div>
            </div>
          </div>
        );
      default:
        return <ProfileTab user={props.user} userDetails={props.userDetails} />;
    }
  };

  return (
    <div className="h-full w-full">
      {/* 内嵌式设置导航 - 保留原有DashboardLayout结构 */}
      <div className="mx-auto max-w-7xl px-4 py-6">
        {/* 设置页面标题区域 */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground dark:text-white mb-2">
                账户设置
              </h1>
              <p className="text-zinc-500 dark:text-zinc-400">
                管理您的个人信息和偏好设置
              </p>
            </div>
            <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              <span>所有更改自动保存</span>
            </div>
          </div>
        </div>

        {/* 内嵌式导航菜单 - 类似标签页设计 */}
        <Card className="mb-6 dark:border-zinc-800">
          <div className="p-4">
            <nav className="flex space-x-1 overflow-x-auto">
              {menuItems.map((item) => (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                    activeTab === item.key
                      ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border border-blue-200 dark:border-blue-700'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-zinc-800 hover:text-gray-900 dark:hover:text-gray-100'
                  }`}
                >
                  <span className="text-lg">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>
        </Card>

        {/* 动态内容区域 */}
        <div className="space-y-6">
          {renderTabContent()}
        </div>
      </div>
    </div>
  );
}

// 导入Badge组件
import { Badge } from '@/components/ui/badge';
