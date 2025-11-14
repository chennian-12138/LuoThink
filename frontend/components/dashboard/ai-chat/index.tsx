'use client';

import DashboardLayout from '@/components/layout';
import ChatMain from './ChatMain';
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

export default function Chat(props: Props) {
  return (
    <DashboardLayout
      userDetails={props.userDetails}
      user={props.user}
      products={props.products}
      subscription={props.subscription}
      title="AI 聊天助手"
      description="基于Kimi AI的智能对话系统"
    >
      <div className="h-full">
        <ChatMain
          user={props.user}
          products={props.products}
          subscription={props.subscription}
          userDetails={props.userDetails}
        />
      </div>
    </DashboardLayout>
  );
}
