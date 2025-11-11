#!/usr/bin/env python3
"""
收集backend目录下所有Python代码文件并合并到一个txt文件中
"""
import os
import glob
from pathlib import Path

def collect_python_files(directory):
    """收集目录下所有的Python文件"""
    python_files = []
    for root, dirs, files in os.walk(directory):
        for file in files:
            if file.endswith('.py'):
                full_path = os.path.join(root, file)
                python_files.append(full_path)
    return sorted(python_files)

def read_file_content(filepath):
    """读取文件内容"""
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            return f.read()
    except Exception as e:
        return f"Error reading {filepath}: {str(e)}"

def create_combined_file(output_filename='backend_code_combined.txt'):
    """创建合并后的代码文件"""
    backend_dir = 'backend'
    
    if not os.path.exists(backend_dir):
        print(f"错误: {backend_dir} 目录不存在")
        return
    
    # 收集所有Python文件
    python_files = collect_python_files(backend_dir)
    
    if not python_files:
        print("没有找到Python文件")
        return
    
    print(f"找到 {len(python_files)} 个Python文件")
    
    # 写入合并文件
    with open(output_filename, 'w', encoding='utf-8') as output_file:
        output_file.write("=" * 80 + "\n")
        output_file.write("BACKEND CODE COLLECTION\n")
        output_file.write("=" * 80 + "\n\n")
        
        for filepath in python_files:
            relative_path = os.path.relpath(filepath, backend_dir)
            
            # 添加文件分隔符
            output_file.write("\n" + "=" * 80 + "\n")
            output_file.write(f"FILE: {relative_path}\n")
            output_file.write("=" * 80 + "\n\n")
            
            # 添加文件内容
            content = read_file_content(filepath)
            output_file.write(content)
            output_file.write("\n")
    
    print(f"代码收集完成！输出文件: {output_filename}")
    print(f"总共处理了 {len(python_files)} 个文件")

if __name__ == "__main__":
    create_combined_file()
