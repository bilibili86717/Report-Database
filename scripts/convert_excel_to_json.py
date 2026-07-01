#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
三方报告数据转换脚本
将Excel表格转换为JSON格式，按报告（文件编号）组织数据
"""

import openpyxl
import json
import re
from datetime import datetime
from pathlib import Path


def clean_text(text):
    if text is None:
        return ""
    text = str(text).strip()
    text = text.replace('\r\n', '\n').replace('\r', '\n')
    text = re.sub(r' +', ' ', text)
    return text


def parse_date(date_str):
    if date_str is None:
        return ""
    date_str = str(date_str).strip()
    formats = [
        '%Y.%m.%d',
        '%Y-%m-%d',
        '%Y/%m/%d',
        '%Y年%m月%d日',
    ]
    for fmt in formats:
        try:
            dt = datetime.strptime(date_str, fmt)
            return dt.strftime('%Y-%m-%d')
        except ValueError:
            continue
    if isinstance(date_str, datetime):
        return date_str.strftime('%Y-%m-%d')
    return date_str


def convert_excel_to_json(excel_path, output_json_path, output_js_path):
    print(f"正在读取Excel文件: {excel_path}")
    wb = openpyxl.load_workbook(excel_path)
    ws = wb.active
    print(f"工作表: {ws.title}")
    print(f"总行数: {ws.max_row}")

    reports = []
    current_product = ""
    current_sample_name = ""
    current_file_number = ""
    current_issue_date = ""
    current_expiry_date = ""
    current_test_category = ""
    current_test_items = []
    report_id = 0

    for row_idx in range(4, ws.max_row + 1):
        seq = ws.cell(row_idx, 2).value
        if seq is None:
            continue

        product_structure = ws.cell(row_idx, 3).value
        sample_name = ws.cell(row_idx, 4).value
        test_item = ws.cell(row_idx, 5).value
        test_data = ws.cell(row_idx, 6).value
        test_standard = ws.cell(row_idx, 7).value
        test_info = ws.cell(row_idx, 8).value
        file_number = ws.cell(row_idx, 9).value
        issue_date = ws.cell(row_idx, 10).value
        expiry_date = ws.cell(row_idx, 11).value
        test_category = ws.cell(row_idx, 12).value

        if product_structure:
            current_product = clean_text(product_structure)
        if sample_name:
            current_sample_name = clean_text(sample_name)

        if file_number:
            if current_file_number and current_test_items:
                report_id += 1
                reports.append({
                    "id": report_id,
                    "productStructure": current_product,
                    "sampleName": current_sample_name,
                    "fileNumber": current_file_number,
                    "issueDate": current_issue_date,
                    "expiryDate": current_expiry_date,
                    "testCategory": current_test_category,
                    "testItems": current_test_items,
                    "testItemCount": len(current_test_items)
                })

            current_file_number = clean_text(file_number)
            current_issue_date = parse_date(issue_date)
            current_expiry_date = parse_date(expiry_date)
            current_test_category = clean_text(test_category)
            current_test_items = []

        if test_item:
            current_test_items.append({
                "name": clean_text(test_item),
                "data": clean_text(test_data),
                "standard": clean_text(test_standard),
                "info": clean_text(test_info)
            })

    if current_file_number and current_test_items:
        report_id += 1
        reports.append({
            "id": report_id,
            "productStructure": current_product,
            "sampleName": current_sample_name,
            "fileNumber": current_file_number,
            "issueDate": current_issue_date,
            "expiryDate": current_expiry_date,
            "testCategory": current_test_category,
            "testItems": current_test_items,
            "testItemCount": len(current_test_items)
        })

    print(f"共提取 {len(reports)} 个报告")

    product_structures = sorted(set(r["productStructure"] for r in reports if r["productStructure"]))
    sample_names = sorted(set(r["sampleName"] for r in reports if r["sampleName"]))
    test_categories = sorted(set(r["testCategory"] for r in reports if r["testCategory"]))
    file_numbers = sorted(set(r["fileNumber"] for r in reports if r["fileNumber"]))

    all_test_item_names = set()
    for r in reports:
        for item in r["testItems"]:
            if item["name"]:
                all_test_item_names.add(item["name"])
    test_item_names = sorted(all_test_item_names)

    total_test_items = sum(len(r["testItems"]) for r in reports)

    data = {
        "version": datetime.now().strftime('%Y.%m.%d'),
        "updateTime": datetime.now().strftime('%Y-%m-%d'),
        "sourceFile": Path(excel_path).name,
        "totalReports": len(reports),
        "totalTestItems": total_test_items,
        "reports": reports,
        "filters": {
            "productStructures": product_structures,
            "sampleNames": sample_names,
            "testCategories": test_categories,
            "testItemNames": test_item_names,
            "fileNumbers": file_numbers
        },
        "stats": {
            "productStructureCount": len(product_structures),
            "sampleNameCount": len(sample_names),
            "testCategoryCount": len(test_categories),
            "testItemNameCount": len(test_item_names),
            "fileNumberCount": len(file_numbers)
        }
    }

    print(f"正在写入JSON文件: {output_json_path}")
    with open(output_json_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    print(f"正在写入JS文件: {output_js_path}")
    with open(output_js_path, 'w', encoding='utf-8') as f:
        f.write("window.REPORT_DATA = ")
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write(";")

    print("\n=== 数据统计 ===")
    print(f"报告总数: {len(reports)}")
    print(f"试验项目总条数: {total_test_items}")
    print(f"产品结构种类: {len(product_structures)}")
    print(f"样品名称种类: {len(sample_names)}")
    print(f"试验项目名称种类: {len(test_item_names)}")
    print(f"试验项目2分类: {len(test_categories)}")

    today = datetime.now()
    expired = 0
    expiring_soon = 0
    for r in reports:
        if r["expiryDate"]:
            try:
                expiry_dt = datetime.strptime(r["expiryDate"], '%Y-%m-%d')
                if expiry_dt < today:
                    expired += 1
                elif expiry_dt < today + datetime.timedelta(days=90):
                    expiring_soon += 1
            except:
                pass
    print(f"已过期报告: {expired}")
    print(f"3个月内过期: {expiring_soon}")

    print(f"\n转换完成！")
    return data


if __name__ == "__main__":
    script_dir = Path(__file__).parent
    project_dir = script_dir.parent

    excel_path = project_dir / "第三方检验报告数据收集-2026.05.23.xlsx"
    output_json_path = project_dir / "data" / "data.json"
    output_js_path = project_dir / "data" / "data.js"

    output_json_path.parent.mkdir(parents=True, exist_ok=True)

    convert_excel_to_json(excel_path, output_json_path, output_js_path)