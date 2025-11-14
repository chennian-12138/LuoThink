'use client';

import React, { useState, useRef } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Upload, Camera, X, Check } from 'lucide-react';
import { message } from 'antd';
import Image from 'next/image';

interface Props {
  currentAvatar?: string;
  userId?: string;
  onAvatarUpdate: (newAvatarUrl: string) => void;
}

export default function AvatarUpload(props: Props) {
  const [isUploading, setIsUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // 验证文件类型
    if (!file.type.startsWith('image/')) {
      message.error('请选择图片文件');
      return;
    }

    // 验证文件大小（最大5MB）
    if (file.size > 5 * 1024 * 1024) {
      message.error('图片大小不能超过5MB');
      return;
    }

    // 创建预览
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreviewUrl(e.target?.result as string);
      setIsEditing(true);
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async () => {
    if (!previewUrl || !fileInputRef.current?.files?.[0]) return;

    setIsUploading(true);
    try {
      // TODO: 集成Supabase Storage上传
      // 这里模拟上传过程
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // 模拟上传成功后的URL
      const fakeAvatarUrl = previewUrl;
      
      // 调用父组件的回调函数
      props.onAvatarUpdate(fakeAvatarUrl);
      
      message.success('头像更新成功');
      setIsEditing(false);
    } catch (error) {
      message.error('头像上传失败，请重试');
      console.error('Avatar upload error:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleCancel = () => {
    setPreviewUrl(null);
    setIsEditing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCameraClick = () => {
    // TODO: 集成摄像头拍照功能
    message.info('摄像头功能开发中...');
  };

  return (
    <div className="space-y-4">
      {/* 当前头像展示 */}
      <div className="flex items-center gap-6">
        <div className="relative">
          <Avatar className="h-24 w-24">
            <AvatarImage 
              src={previewUrl || props.currentAvatar} 
              alt="用户头像"
            />
            <AvatarFallback className="text-3xl font-bold">
              {props.userId ? props.userId.substring(0, 2).toUpperCase() : '用户'}
            </AvatarFallback>
          </Avatar>
          
          {/* 编辑状态下的遮罩 */}
          {isEditing && previewUrl && (
            <div className="absolute inset-0 bg-black bg-opacity-50 rounded-full flex items-center justify-center">
              <Check className="h-8 w-8 text-white" />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <h4 className="font-semibold text-foreground dark:text-white">
            个人头像
          </h4>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            支持 JPG、PNG、GIF 格式，最大 5MB
          </p>
          
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              <Upload className="h-4 w-4 mr-2" />
              选择图片
            </Button>
            
            <Button
              size="sm"
              variant="outline"
              onClick={handleCameraClick}
              disabled={isUploading}
            >
              <Camera className="h-4 w-4 mr-2" />
              拍照
            </Button>
          </div>
        </div>
      </div>

      {/* 预览和操作按钮 */}
      {isEditing && previewUrl && (
        <Card className="p-4 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800">
          <div className="space-y-3">
            <h5 className="font-medium text-foreground dark:text-white">
              预览新头像
            </h5>
            <div className="flex items-center gap-4">
              <div className="relative h-16 w-16 rounded-full overflow-hidden border-2 border-zinc-200 dark:border-zinc-600">
                <Image
                  src={previewUrl}
                  alt="头像预览"
                  fill
                  className="object-cover"
                />
              </div>
              <div className="text-sm text-zinc-500 dark:text-zinc-400">
                <p>• 图片预览</p>
                <p>• 点击确认上传</p>
              </div>
            </div>
            
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={handleUpload}
                disabled={isUploading}
                className="flex-1"
              >
                <Check className="h-4 w-4 mr-2" />
                {isUploading ? '上传中...' : '确认上传'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleCancel}
                disabled={isUploading}
                className="flex-1"
              >
                <X className="h-4 w-4 mr-2" />
                取消
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* 隐藏的文件输入 */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
      />
    </div>
  );
}
