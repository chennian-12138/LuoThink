'use client';

import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { handleRequest } from '@/utils/auth-helpers/client';
import { updateEmail, updateName } from '@/utils/auth-helpers/server';
import { User } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { HiOutlineCheck } from 'react-icons/hi';
import { HiOutlineBellAlert } from 'react-icons/hi2';
import Notification from './components/notification';
import AvatarUpload from './AvatarUpload';

interface Props {
  user: User | null | undefined;
  userDetails: { [x: string]: any } | null;
}

export default function ProfileTab(props: Props) {
  const [nameError, setNameError] = useState<{
    status: boolean;
    message: string;
  }>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  const handleSubmitEmail = async (e: React.FormEvent<HTMLFormElement>) => {
    setIsSubmitting(true);
    if (e.currentTarget.newEmail.value === props.user.email) {
      e.preventDefault();
      setIsSubmitting(false);
      return;
    }
    handleRequest(e, updateEmail, router);
    setIsSubmitting(false);
  };

  const handleSubmitName = async (e: React.FormEvent<HTMLFormElement>) => {
    setIsSubmitting(true);
    if (e.currentTarget.fullName.value === props.user.user_metadata.full_name) {
      e.preventDefault();
      setIsSubmitting(false);
      return;
    }
    handleRequest(e, updateName, router);
    setIsSubmitting(false);
  };

  const handleAvatarUpdate = (newAvatarUrl: string) => {
    // 头像更新成功后的处理
    console.log('头像已更新:', newAvatarUrl);
  };

  const notifications = [
    { message: '您的资料已更新成功。', time: '1小时前' },
    { message: '您有新消息！', time: '2小时前' },
    { message: '您的会员即将到期！', time: '3小时前' }
  ];

  return (
    <div className="space-y-8">
      {/* 头像上传区域 - 更大气 */}
      <div>
        <h2 className="text-2xl font-bold mb-6 text-foreground dark:text-white">
          头像设置
        </h2>
        <Card className="p-8 dark:border-zinc-800">
          <AvatarUpload
            currentAvatar={props.user?.user_metadata.avatar_url}
            userId={props.user?.id}
            onAvatarUpdate={handleAvatarUpdate}
          />
        </Card>
      </div>

      {/* 基本信息 - 更宽敞 */}
      <div>
        <h2 className="text-2xl font-bold mb-6 text-foreground dark:text-white">
          基本信息
        </h2>
        <Card className="p-8 dark:border-zinc-800">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div>
              <label className="mb-3 flex items-center font-semibold text-lg text-foreground dark:text-white">
                姓名
                <span className="ml-2 text-sm font-normal text-zinc-500 dark:text-zinc-400">
                  (最多30个字符)
                </span>
              </label>
              <form
                id="nameForm"
                onSubmit={(e) => handleSubmitName(e)}
                className="space-y-4"
              >
                <Input
                  type="text"
                  name="fullName"
                  defaultValue={props.user?.user_metadata.full_name ?? ''}
                  placeholder="请输入您的姓名"
                  className="text-lg py-3"
                />
                <Button
                  type="submit"
                  form="nameForm"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto px-8 py-3"
                >
                  更新姓名
                </Button>
              </form>
            </div>

            <div>
              <label className="mb-3 flex items-center font-semibold text-lg text-foreground dark:text-white">
                邮箱地址
                <span className="ml-2 text-sm font-normal text-zinc-500 dark:text-zinc-400">
                  (我们将发送验证邮件)
                </span>
              </label>
              <form
                id="emailForm"
                onSubmit={(e) => handleSubmitEmail(e)}
                className="space-y-4"
              >
                <Input
                  type="email"
                  name="newEmail"
                  defaultValue={props.user?.email ?? ''}
                  placeholder="请输入您的邮箱地址"
                  className="text-lg py-3"
                />
                <Button
                  type="submit"
                  form="emailForm"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto px-8 py-3"
                >
                  更新邮箱
                </Button>
              </form>
            </div>
          </div>
        </Card>
      </div>

      {/* 账户信息展示 - 新增 */}
      <div>
        <h2 className="text-2xl font-bold mb-6 text-foreground dark:text-white">
          账户信息
        </h2>
        <Card className="p-8 dark:border-zinc-800">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-2">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">用户ID</p>
              <p className="font-mono text-sm break-all">{props.user?.id}</p>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">账户状态</p>
              <p className="font-semibold text-green-600 dark:text-green-400">活跃</p>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">最后登录</p>
              <p className="font-semibold">
                {props.user?.last_sign_in_at 
                  ? new Date(props.user.last_sign_in_at).toLocaleString()
                  : '暂无记录'}
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">注册时间</p>
              <p className="font-semibold">
                {props.user?.created_at 
                  ? new Date(props.user.created_at).toLocaleDateString()
                  : '未知'}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* 通知设置 - 更大气 */}
      <div>
        <h2 className="text-2xl font-bold mb-6 text-foreground dark:text-white">
          通知偏好
        </h2>
        <Card className="p-8 dark:border-zinc-800">
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 rounded-lg bg-zinc-50 dark:bg-zinc-800/50">
              <div>
                <h3 className="font-semibold text-lg text-foreground dark:text-white">
                  推送通知
                </h3>
                <p className="text-zinc-500 dark:text-zinc-400 mt-1">
                  在您的设备上接收实时通知
                </p>
              </div>
              <Switch defaultChecked className="scale-125" />
            </div>

            <div className="flex items-center justify-between p-4 rounded-lg bg-zinc-50 dark:bg-zinc-800/50">
              <div>
                <h3 className="font-semibold text-lg text-foreground dark:text-white">
                  邮件通知
                </h3>
                <p className="text-zinc-500 dark:text-zinc-400 mt-1">
                  接收重要更新、活动通知和账户信息
                </p>
              </div>
              <Switch defaultChecked className="scale-125" />
            </div>

            <div className="flex items-center justify-between p-4 rounded-lg bg-zinc-50 dark:bg-zinc-800/50">
              <div>
                <h3 className="font-semibold text-lg text-foreground dark:text-white">
                  短信通知
                </h3>
                <p className="text-zinc-500 dark:text-zinc-400 mt-1">
                  接收安全提醒和重要账户变更通知
                </p>
              </div>
              <Switch className="scale-125" />
            </div>
          </div>
        </Card>
      </div>

      {/* 最近活动 - 更大气 */}
      <div>
        <h2 className="text-2xl font-bold mb-6 text-foreground dark:text-white">
          最近活动
        </h2>
        <Card className="p-8 dark:border-zinc-800">
          <div className="space-y-6">
            {notifications.map((notification, index) => (
              <div key={index} className="flex items-start gap-4 p-4 rounded-lg bg-zinc-50 dark:bg-zinc-800/50">
                <div className={`w-3 h-3 rounded-full mt-2 ${
                  index === 0 ? 'bg-green-500' : index === 1 ? 'bg-yellow-500' : 'bg-blue-500'
                }`} />
                <div className="flex-1">
                  <p className="font-medium text-foreground dark:text-white">
                    {notification.message}
                  </p>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                    {notification.time}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <Button className="w-full mt-6 py-3">
            <HiOutlineCheck className="mr-2 h-5 w-5" />
            全部标记为已读
          </Button>
        </Card>
      </div>
    </div>
  );
}
