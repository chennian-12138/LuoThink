'use client';

import React, { useState } from 'react';
import DashboardLayout from '@/components/layout';
import SettingsLayout from './SettingsLayout';
import { Database } from '@/types/types_db';
import { User } from '@supabase/supabase-js';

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

export default function Settings(props: Props) {
  return (
    <DashboardLayout
      userDetails={props.userDetails}
      user={props.user}
      products={props.products}
      subscription={props.subscription}
      title="账户设置"
      description="管理您的个人信息和偏好设置"
    >
      <SettingsLayout
        user={props.user}
        products={props.products}
        subscription={props.subscription}
        userDetails={props.userDetails}
      />
    </DashboardLayout>
  );
}
