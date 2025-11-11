import Stripe from 'stripe';
import { ComponentType, ReactNode } from 'react';

export type OpenAIModel = 'gpt-3.5-turbo' | 'gpt-4' | 'gpt-4-1106-preview';

export interface TranslateBody {
  // inputLanguage: string;
  // outputLanguage: string;
  topic: string;
  paragraphs: string;
  essayType: string;
  model: OpenAIModel;
  type?: 'review' | 'refactor' | 'complexity' | 'normal';
}
export interface ChatBody {
  inputMessage: string;
  model: OpenAIModel;
  apiKey?: string | undefined | null;
}
export interface TranslateResponse {
  code: string;
}

export interface PageMeta {
  title: string;
  description: string;
  cardImage: string;
}

export interface Customer {
  id: string /* primary key */;
  stripe_customer_id?: string;
}

export interface Product {
  id: string /* primary key */;
  active?: boolean;
  name?: string;
  description?: string;
  image?: string;
  metadata?: Stripe.Metadata;
}

export interface ProductWithPrice extends Product {
  prices?: Price[];
}

export interface UserDetails {
  id: string /* primary key */;
  first_name: string;
  last_name: string;
  full_name?: string;
  avatar_url?: string;
  billing_address?: Stripe.Address;
  payment_method?: Stripe.PaymentMethod[Stripe.PaymentMethod.Type];
}

export interface Price {
  id: string /* primary key */;
  product_id?: string /* foreign key to products.id */;
  active?: boolean;
  description?: string;
  unit_amount?: number;
  currency?: string;
  type?: Stripe.Price.Type;
  interval?: Stripe.Price.Recurring.Interval;
  interval_count?: number;
  trial_period_days?: number | null;
  metadata?: Stripe.Metadata;
  products?: Product;
}

export interface PriceWithProduct extends Price {}

export interface Subscription {
  id: string /* primary key */;
  user_id: string;
  status?: Stripe.Subscription.Status;
  metadata?: Stripe.Metadata;
  price_id?: string /* foreign key to prices.id */;
  quantity?: number;
  cancel_at_period_end?: boolean;
  created: string;
  current_period_start: string;
  current_period_end: string;
  ended_at?: string;
  cancel_at?: string;
  canceled_at?: string;
  trial_start?: string;
  trial_end?: string;
  prices?: Price;
}

export interface IRoute {
  path: string;
  name: string;
  layout?: string;
  exact?: boolean;
  component?: ComponentType;
  icon?: JSX.Element;
  secondary?: boolean;
  collapse?: boolean;
  items?: IRoute[];
  rightElement?: boolean;
  invisible?: boolean;
}

export interface EssayBody {
  topic: string;
  words: '300' | '200';
  essayType: '' | 'Argumentative' | 'Classic' | 'Persuasive' | 'Critique';
  model: OpenAIModel;
  apiKey?: string | undefined;
}
export interface PremiumEssayBody {
  words: string;
  topic: string;
  essayType:
    | ''
    | 'Argumentative'
    | 'Classic'
    | 'Persuasive'
    | 'Memoir'
    | 'Critique'
    | 'Compare/Contrast'
    | 'Narrative'
    | 'Descriptive'
    | 'Expository'
    | 'Cause and Effect'
    | 'Reflective'
    | 'Informative';
  tone: string;
  citation: string;
  level: string;
  model: OpenAIModel;
  apiKey?: string | undefined;
}

export interface LiteratureBody {
  mode : 'pdf' | 'keywords';
  payload: string;
}

export interface LiteratureAuthor {
  name: string;
  orcid?: string;
}

export interface LiteratureJournal {
  name: string;
  issn?: string;
}

export interface LiteraturePaper {
  id: string;
  title: string;
  authors: LiteratureAuthor[];
  publication_year: number;
  journal?: LiteratureJournal;
  abstract?: string;
  doi?: string;
  url: string;
  citation_count: number;
  open_access: boolean;
  topics: string[];
  created_date?: string;
  updated_date?: string;
}

export interface LiteratureSearchResponse {
  papers: LiteraturePaper[];
  total_count: number;
  page: number;
  per_page: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface LiteratureDetailResponse {
  paper: LiteraturePaper;
  related_papers: LiteraturePaper[];
  citations: LiteraturePaper[];
}

// 保持向后兼容的接口（用于适配旧的组件）
export interface LiteratureBasicInfo {
  id: string;
  doi?: string;
  title?: string;
  publication_year?: number;
  publication_date?: string;
  type?: string;
  cited_by_count?: number;
  abstract?: string;
}

export interface LiteratureAuthorLegacy {
  name: string;
  id: string;
}

export interface LiteratureTopicLegacy {
  name: string;
  id: string;
  score: number;
}

export interface LiteratureResponse {
  basic: LiteratureBasicInfo;
  authors: LiteratureAuthorLegacy[];
  topics: LiteratureTopicLegacy[];
  references: string[]; // OpenAlex ID列表
}

// 网络可视化相关类型
export interface NetworkNode {
  id: string;
  label: string;
  x: number;
  y: number;
  cluster: number;
  weights: {
    Documents: number;
    Citations: number;
    'Norm. citations': number;
  };
  scores: {
    'Avg. pub. year': number;
    'Avg. citations': number;
    'Avg. norm. citations': number;
  };
  authors?: string;
}

export interface NetworkLink {
  source_id: string;
  target_id: string;
  strength: number;
}

export interface NetworkData {
  network: {
    items: NetworkNode[];
    links: NetworkLink[];
  };
  metadata: {
    generated_at: string;
    query: string;
    total_papers: number;
    total_clusters: number;
    clustering_method: string;
  };
}

export interface NetworkGenerationRequest {
  keywords: string;
  max_papers?: number;
  clustering_method?: 'traditional' | 'llm';
}
