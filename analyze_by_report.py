import openpyxl

wb = openpyxl.load_workbook(r'd:\00、AI学习\03、AI写程序\写好的程序\49. 三方报告数据\第三方检验报告数据收集-2026.05.23.xlsx')
ws = wb.active

print("=== 按文件编号分组分析 ===\n")

# 逐行读取
current_product = ""
current_file_number = ""
current_issue_date = ""
current_expiry_date = ""
current_test_category = ""
current_sample_name = ""
test_items = []
report_count = 0
all_reports = []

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
    
    # 更新产品结构（向下填充）
    if product_structure:
        current_product = str(product_structure).strip()
    if sample_name:
        current_sample_name = str(sample_name).strip()
    
    # 如果遇到新的文件编号，说明是新的报告
    if file_number:
        # 保存上一个报告
        if current_file_number and test_items:
            all_reports.append({
                'product_structure': current_product,
                'sample_name': current_sample_name,
                'file_number': current_file_number,
                'issue_date': current_issue_date,
                'expiry_date': current_expiry_date,
                'test_category': current_test_category,
                'test_items': test_items
            })
            report_count += 1
        
        # 开始新报告
        current_file_number = str(file_number).strip()
        current_issue_date = str(issue_date).strip() if issue_date else ""
        current_expiry_date = str(expiry_date).strip() if expiry_date else ""
        current_test_category = str(test_category).strip() if test_category else ""
        test_items = []
    
    # 添加试验项目
    if test_item:
        test_items.append({
            'name': str(test_item).strip(),
            'data': str(test_data).strip() if test_data else "",
            'standard': str(test_standard).strip() if test_standard else "",
            'info': str(test_info).strip() if test_info else ""
        })

# 保存最后一个报告
if current_file_number and test_items:
    all_reports.append({
        'product_structure': current_product,
        'sample_name': current_sample_name,
        'file_number': current_file_number,
        'issue_date': current_issue_date,
        'expiry_date': current_expiry_date,
        'test_category': current_test_category,
        'test_items': test_items
    })
    report_count += 1

print(f"共找到 {report_count} 个报告（按文件编号分组）\n")

# 统计
product_structures = set()
sample_names = set()
test_categories = set()
total_test_items = 0
expired_count = 0

from datetime import datetime
today = datetime.now()

for r in all_reports:
    if r['product_structure']:
        product_structures.add(r['product_structure'])
    if r['sample_name']:
        sample_names.add(r['sample_name'])
    if r['test_category']:
        test_categories.add(r['test_category'])
    total_test_items += len(r['test_items'])
    
    if r['expiry_date']:
        try:
            expiry = datetime.strptime(r['expiry_date'], '%Y.%m.%d')
            if expiry < today:
                expired_count += 1
        except:
            pass

print(f"涉及产品结构: {len(product_structures)} 种")
print(f"样品名称: {len(sample_names)} 种")
print(f"试验项目2分类: {len(test_categories)} 种")
print(f"试验项目总条数: {total_test_items}")
print(f"已过期报告: {expired_count}")
print()

# 打印前10个报告
print("=== 前10个报告 ===")
for i, r in enumerate(all_reports[:10]):
    print(f"\n[{i+1}] {r['product_structure'][:50]}")
    print(f"    文件编号: {r['file_number']}")
    print(f"    样品名称: {r['sample_name']}")
    print(f"    试验项目数: {len(r['test_items'])}")
    print(f"    有效日期: {r['expiry_date']}")
    print(f"    试验项目2: {r['test_category'][:30] if r['test_category'] else '无'}")

# 打印后10个报告
print("\n\n=== 后10个报告 ===")
for i, r in enumerate(all_reports[-10:]):
    idx = len(all_reports) - 10 + i
    print(f"\n[{idx+1}] {r['product_structure'][:50]}")
    print(f"    文件编号: {r['file_number']}")
    print(f"    样品名称: {r['sample_name']}")
    print(f"    试验项目数: {len(r['test_items'])}")
    print(f"    有效日期: {r['expiry_date']}")