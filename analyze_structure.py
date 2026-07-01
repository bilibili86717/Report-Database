import openpyxl

wb = openpyxl.load_workbook(r'd:\00、AI学习\03、AI写程序\写好的程序\49. 三方报告数据\第三方检验报告数据收集-2026.05.23.xlsx')
ws = wb.active

print("=== 分析产品结构与文件编号的对应关系 ===\n")

# 逐行读取，记录每个产品结构组的情况
current_product = ""
current_file_number = ""
current_issue_date = ""
current_expiry_date = ""
current_test_category = ""
group_start_row = 0
test_items = []

groups = []

for row_idx in range(4, ws.max_row + 1):
    seq = ws.cell(row_idx, 2).value
    if seq is None:
        continue
    
    product_structure = ws.cell(row_idx, 3).value
    file_number = ws.cell(row_idx, 9).value
    issue_date = ws.cell(row_idx, 10).value
    expiry_date = ws.cell(row_idx, 11).value
    test_category = ws.cell(row_idx, 12).value
    sample_name = ws.cell(row_idx, 4).value
    test_item = ws.cell(row_idx, 5).value
    
    # 如果遇到新的产品结构
    if product_structure:
        # 保存上一个组
        if current_product:
            groups.append({
                'product': current_product,
                'file_number': current_file_number,
                'issue_date': current_issue_date,
                'expiry_date': current_expiry_date,
                'test_category': current_test_category,
                'start_row': group_start_row,
                'end_row': row_idx - 1,
                'item_count': len(test_items),
                'test_items': test_items[:5]  # 只保留前5个用于查看
            })
        
        # 开始新的组
        current_product = str(product_structure).strip()
        current_file_number = str(file_number).strip() if file_number else ""
        current_issue_date = str(issue_date).strip() if issue_date else ""
        current_expiry_date = str(expiry_date).strip() if expiry_date else ""
        current_test_category = str(test_category).strip() if test_category else ""
        group_start_row = row_idx
        test_items = []
    
    # 累加试验项目
    if test_item:
        test_items.append(str(test_item).strip())
    
    # 如果当前行有文件编号，更新（可能在组的中间或末尾）
    if file_number:
        current_file_number = str(file_number).strip()
    if issue_date:
        current_issue_date = str(issue_date).strip()
    if expiry_date:
        current_expiry_date = str(expiry_date).strip()
    if test_category:
        current_test_category = str(test_category).strip()

# 保存最后一个组
if current_product:
    groups.append({
        'product': current_product,
        'file_number': current_file_number,
        'issue_date': current_issue_date,
        'expiry_date': current_expiry_date,
        'test_category': current_test_category,
        'start_row': group_start_row,
        'end_row': ws.max_row,
        'item_count': len(test_items),
        'test_items': test_items[:5]
    })

print(f"共找到 {len(groups)} 个产品结构组\n")

# 统计有/无文件编号的组
with_file = sum(1 for g in groups if g['file_number'])
without_file = sum(1 for g in groups if not g['file_number'])
print(f"有文件编号的组: {with_file}")
print(f"无文件编号的组: {without_file}")
print()

# 打印所有组的概览
print("=== 所有产品结构组 ===")
for i, g in enumerate(groups):
    has_file = "✓" if g['file_number'] else "✗"
    print(f"\n[{i+1}] {has_file} {g['product'][:60]}")
    print(f"    行范围: {g['start_row']}-{g['end_row']}, 试验项目数: {g['item_count']}")
    if g['file_number']:
        print(f"    文件编号: {g['file_number']}")
        print(f"    发放日期: {g['issue_date']}, 有效日期: {g['expiry_date']}")
    if g['test_category']:
        print(f"    试验项目2: {g['test_category']}")
    print(f"    前5个试验项: {', '.join(g['test_items'])}")

# 详细查看前10个组
print("\n\n=== 前10个组的详细数据 ===")
for i, g in enumerate(groups[:10]):
    print(f"\n--- 组 {i+1}: {g['product'][:50]} ---")
    print(f"  行: {g['start_row']}-{g['end_row']}")
    print(f"  文件编号: {g['file_number'] or '无'}")
    print(f"  试验项目数: {g['item_count']}")