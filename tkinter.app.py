import tkinter as tk
from tkinter import ttk
import os
import re
import threading
import time
from pathlib import Path
import ssl
ssl._create_default_https_context = ssl._create_unverified_context
import easyocr
from PIL import Image

class LavouisplitApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Lavouisplit")
        self.root.geometry("900x600")
        self.root.configure(bg="#0d1117")

        # --- DATA STATE ---
        self.captures_path = Path("captures")
        self.ocr_cache = {}  # { filename: int_score }
        self.rows_data = []  # Processed results for the table
        self.reader = None
        self.is_loading_ocr = True

        self.setup_styles()
        self.create_widgets()

        # Start background OCR engine and folder crawler
        threading.Thread(target=self.init_ocr_and_crawler, daemon=True).start()

    def setup_styles(self):
        style = ttk.Style()
        style.theme_use('clam')
        style.configure("Treeview", 
                        background="#161b22", 
                        foreground="#e6edf3", 
                        fieldbackground="#161b22", 
                        rowheight=30,
                        font=("Segoe UI", 10))
        style.configure("Treeview.Heading", 
                        background="#0d1117", 
                        foreground="#8b949e", 
                        font=("Segoe UI", 9, "bold"))
        # Highlighting the best scores
        style.map("Treeview", background=[('selected', '#21262d')])
        
    def create_widgets(self):
        # Tabs
        self.notebook = ttk.Notebook(self.root)
        self.notebook.pack(expand=True, fill="both", padx=10, pady=10)

        # Tab: Results Table
        self.tab_results = tk.Frame(self.notebook, bg="#0d1117")
        self.notebook.add(self.tab_results, text="  Live Splits  ")

        cols = ("n", "s20", "s10_split", "total", "final")
        self.tree = ttk.Treeview(self.tab_results, columns=cols, show="headings")

        self.tree.heading("n", text="ATTEMPT")
        self.tree.heading("s20", text="SCORE @20s")
        self.tree.heading("s10_split", text="SPLIT 20→10")
        self.tree.heading("total", text="TOTAL @10s")
        self.tree.heading("final", text="FINAL SCORE")

        self.tree.column("n", width=100, anchor="center")
        self.tree.column("s20", width=150, anchor="e")
        self.tree.column("s10_split", width=150, anchor="e")
        self.tree.column("total", width=150, anchor="e")
        self.tree.column("final", width=150, anchor="e")

        # Scrollbar
        sb = ttk.Scrollbar(self.tab_results, orient="vertical", command=self.tree.yview)
        self.tree.configure(yscrollcommand=sb.set)
        
        self.tree.pack(side="left", fill="both", expand=True)
        sb.pack(side="right", fill="y")

        # Status Bar
        self.status_var = tk.StringVar(value="Initializing OCR...")
        self.status_bar = tk.Label(self.root, textvariable=self.status_var, 
                                  bg="#010409", fg="#484f58", anchor="w", padx=10)
        self.status_bar.pack(side="bottom", fill="x")

        # Tags for colors
        self.tree.tag_configure('gold', foreground="#FFD700", font=("Segoe UI", 10, "bold"))

    def init_ocr_and_crawler(self):
        """Initializes the OCR and then starts the infinite loop for crawling."""
        self.reader = easyocr.Reader(["en"], gpu=False)
        self.is_loading_ocr = False
        self.status_var.set("OCR Ready. Watching captures folder...")
        
        while True:
            self.crawl_folder()
            time.sleep(2) # Refresh every 2 seconds

    def run_ocr(self, file_path):
        """Performs OCR on a single image if not already in cache."""
        if file_path.name in self.ocr_cache:
            return self.ocr_cache[file_path.name]

        try:
            results = self.reader.readtext(str(file_path), allowlist="0123456789")
            if results:
                # Get digits from the result with the highest confidence
                best = max(results, key=lambda x: x[2])
                digits = re.sub(r"\D", "", best[1])
                val = int(digits) if digits else 0
            else:
                val = 0
            
            self.ocr_cache[file_path.name] = val
            return val
        except Exception as e:
            print(f"OCR Error on {file_path.name}: {e}")
            return 0

    def crawl_folder(self):
        """Scans the captures directory and processes files."""
        if not self.captures_path.exists():
            return

        # 1. Group files by attempt number
        data_map = {}
        for f in sorted(self.captures_path.glob("attempt*_*s.png")):
            m = re.match(r"attempt(\d+)_(\d+)s\.png", f.name)
            if not m: continue
            attempt_n = int(m.group(1))
            seconds   = int(m.group(2))
            data_map.setdefault(attempt_n, {})[seconds] = self.run_ocr(f)

        for f in sorted(self.captures_path.glob("attempt*_final.png")):
            m = re.match(r"attempt(\d+)_final\.png", f.name)
            if not m: continue
            attempt_n = int(m.group(1))
            data_map.setdefault(attempt_n, {})["final"] = self.run_ocr(f)

        # 2. Calculate splits
        new_rows = []
        for n in sorted(data_map.keys(), reverse=True): # Newest first
            d = data_map[n]
            s20 = d.get(20)
            s10 = d.get(10)

            split_diff = (s10 - s20) if (s20 is not None and s10 is not None) else None

            new_rows.append({
                "n": n,
                "s20": s20,
                "s10_split": split_diff,
                "total": s10,
                "final": d.get("final"),
            })

        self.rows_data = new_rows
        # 3. Tell the GUI thread to update the table
        self.root.after(0, self.update_table_ui)

    def update_table_ui(self):
        """Re-populates the Treeview with calculated data."""
        best_s20   = max((r['s20']      for r in self.rows_data if r['s20']      is not None), default=-1)
        best_split = max((r['s10_split'] for r in self.rows_data if r['s10_split'] is not None), default=-1)
        best_final = max((r['final']    for r in self.rows_data if r['final']    is not None), default=-1)

        self.tree.delete(*self.tree.get_children())

        for r in self.rows_data:
            s20_disp   = r['s20']       if r['s20']       is not None else "—"
            split_disp = f"+{r['s10_split']}" if r['s10_split'] is not None else "—"
            total_disp = r['total']     if r['total']     is not None else "—"
            final_disp = r['final']     if r['final']     is not None else "—"

            item_id = self.tree.insert("", "end", values=(
                f"Attempt {r['n']:03d}",
                s20_disp,
                split_disp,
                total_disp,
                final_disp,
            ))

            if r['final'] == best_final and best_final > 0:
                self.tree.item(item_id, tags=('gold',))

        self.status_var.set(f"Last updated: {time.strftime('%H:%M:%S')} · {len(self.rows_data)} attempts tracked.")

if __name__ == "__main__":
    root = tk.Tk()
    app = LavouisplitApp(root)
    root.mainloop()
