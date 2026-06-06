import http.server
import socketserver
import json
import sqlite3
import os
import sys
from urllib.parse import unquote

PORT = int(os.environ.get("PORT", 8080))
DB_FILE = "orders.db"

# Initialize SQLite Database
def init_db():
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    
    # Create orders table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            product TEXT,
            message TEXT,
            date TEXT,
            status TEXT DEFAULT 'Pending',
            user_id TEXT
        )
    ''')
    
    # Try to add user_id column if the table already exists from an older version
    try:
        cursor.execute("ALTER TABLE orders ADD COLUMN user_id TEXT")
    except sqlite3.OperationalError:
        pass # Ignore if it already exists

    # Create users table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            phone TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            name TEXT NOT NULL
        )
    ''')
    
    # Create settings table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
    ''')
    
    # Create products table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS products (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            desc_uz TEXT,
            desc_ru TEXT,
            desc_en TEXT,
            price_uz TEXT,
            price_ru TEXT,
            price_en TEXT,
            badge_uz TEXT,
            badge_ru TEXT,
            badge_en TEXT,
            image_url TEXT
        )
    ''')
    conn.commit()
    
    # Check if database is empty to insert mock orders
    cursor.execute("SELECT COUNT(*) FROM orders")
    count = cursor.fetchone()[0]
    
    if count == 0:
        mock_orders = [
            ('SF-482103', 'Alisher Karimov', '+998 (90) 123-45-67', 'Saffo 1.5L', 
             'Katta oilaviy tadbir uchun 10 ta blok suv kerak. Yetkazib berish narxini kelishaylik.', 
             '03.06.2026, 15:30:10', 'Pending'),
            ('SF-782190', 'Malika Ahmedova', '+998 (93) 987-65-43', 'Saffo 0.5L', 
             'Ofisimiz uchun haftalik 5 blok 0.5L li suv kerak.', 
             '04.06.2026, 09:12:45', 'Completed'),
            ('SF-390124', 'Jasur Mansurov', '+998 (99) 333-22-11', 'Saffo 1.0L', 
             'Sog\'lomlashtirish markazi uchun har kuni 2 blok yetkazib berish shartnomasi bo\'yicha.', 
             '04.06.2026, 11:22:15', 'Pending')
        ]
        
        cursor.executemany(
            "INSERT INTO orders (id, name, phone, product, message, date, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
            mock_orders
        )
        conn.commit()
        print("Boshlang'ich test buyurtmalari SQLite bazasiga yuklandi.")
        
    cursor.execute("SELECT COUNT(*) FROM settings")
    if cursor.fetchone()[0] == 0:
        cursor.execute("INSERT INTO settings (key, value) VALUES ('default_lang', 'uz')")
        conn.commit()
        
    cursor.execute("SELECT COUNT(*) FROM products")
    if cursor.fetchone()[0] == 0:
        mock_products = [
            (
                'Saffo 0.5L', 'Saffo 0.5L',
                "Sayohatlar va faol hayot tarzi uchun qulay o'lchamdagi premium shisha idish.",
                "Премиальная бутылка удобного размера для путешествий и активного образа жизни.",
                "A premium bottle in a convenient size for travels and an active lifestyle.",
                "Qulay o'lcham", "Удобный размер", "Convenient Size",
                "Ommabop", "Популярный", "Popular",
                "assets/bottle.png"
            ),
            (
                'Saffo 1.0L', 'Saffo 1.0L',
                "Kunlik suv balansini to'liq saqlash uchun ideal hajm. Ish va o'qish uchun mukammal.",
                "Идеальный объем для поддержания полного дневного водного баланса. Отлично для работы и учебы.",
                "Ideal volume to fully maintain your daily water balance. Perfect for work and study.",
                "Optimal balans", "Оптимальный баланс", "Optimal Balance",
                "", "", "",
                "assets/bottle.png"
            ),
            (
                'Saffo 1.5L', 'Saffo 1.5L',
                "Oila davrasida, tushlik va kechki ovqat paytida dasturxoningiz ko'rki bo'luvchi hajm.",
                "Объем, который украсит ваш стол в кругу семьи, за обедом и ужином.",
                "A volume that will adorn your table with family, at lunch and dinner.",
                "Oila uchun", "Для семьи", "For the Family",
                "", "", "",
                "assets/bottle.png"
            )
        ]
        cursor.executemany(
            "INSERT INTO products (id, name, desc_uz, desc_ru, desc_en, price_uz, price_ru, price_en, badge_uz, badge_ru, badge_en, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            mock_products
        )
        conn.commit()
        print("Boshlang'ich mahsulotlar SQLite bazasiga yuklandi.")

    conn.close()


class SaffoRequestHandler(http.server.SimpleHTTPRequestHandler):
    
    # Set CORS headers for local testing convenience
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()

    # Handle Preflight OPTIONS requests
    def do_OPTIONS(self):
        self.send_response(200, "OK")
        self.end_headers()

    # GET request handler (serves static files and API requests)
    def do_GET(self):
        if self.path == "/api/orders":
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            
            try:
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                cursor.execute("SELECT id, name, phone, product, message, date, status, user_id FROM orders ORDER BY date DESC")
                rows = cursor.fetchall()
                conn.close()
                
                # Convert DB rows to list of dictionaries
                orders = []
                for row in rows:
                    orders.append({
                        "id": row[0],
                        "name": row[1],
                        "phone": row[2],
                        "product": row[3],
                        "message": row[4],
                        "date": row[5],
                        "status": row[6],
                        "user_id": row[7]
                    })
                
                response_json = json.dumps(orders, ensure_ascii=False)
                self.wfile.write(response_json.encode('utf-8'))
                
            except Exception as e:
                self.send_error(500, f"Database error: {str(e)}")
                
        elif self.path.startswith("/api/user/orders?user_id="):
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            
            user_id = unquote(self.path.split("user_id=")[1])
            try:
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                cursor.execute("SELECT id, name, phone, product, message, date, status, user_id FROM orders WHERE user_id = ? ORDER BY date DESC", (user_id,))
                rows = cursor.fetchall()
                conn.close()
                
                orders = []
                for row in rows:
                    orders.append({
                        "id": row[0],
                        "name": row[1],
                        "phone": row[2],
                        "product": row[3],
                        "message": row[4],
                        "date": row[5],
                        "status": row[6],
                        "user_id": row[7]
                    })
                
                self.wfile.write(json.dumps(orders, ensure_ascii=False).encode('utf-8'))
            except Exception as e:
                self.send_error(500, f"Database error: {str(e)}")
                
        elif self.path == "/api/settings":
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            
            try:
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                cursor.execute("SELECT key, value FROM settings")
                rows = cursor.fetchall()
                conn.close()
                
                settings = {row[0]: row[1] for row in rows}
                
                response_json = json.dumps(settings, ensure_ascii=False)
                self.wfile.write(response_json.encode('utf-8'))
                
            except Exception as e:
                self.send_error(500, f"Database error: {str(e)}")
                
        elif self.path == "/api/products":
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            try:
                conn = sqlite3.connect(DB_FILE)
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()
                cursor.execute("SELECT * FROM products")
                rows = cursor.fetchall()
                conn.close()
                products = [dict(row) for row in rows]
                self.wfile.write(json.dumps(products, ensure_ascii=False).encode('utf-8'))
            except Exception as e:
                self.send_error(500, f"Database error: {str(e)}")
                
        else:
            # Serve standard static files
            super().do_GET()

    # POST request handler (saves new order and clears database)
    def do_POST(self):
        if self.path == "/api/orders":
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            
            try:
                order_data = json.loads(post_data.decode('utf-8'))
                user_id = order_data.get('user_id', None)
                
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                cursor.execute(
                    "INSERT INTO orders (id, name, phone, product, message, date, status, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        order_data['id'],
                        order_data['name'],
                        order_data['phone'],
                        order_data['product'],
                        order_data['message'],
                        order_data['date'],
                        order_data['status'],
                        user_id
                    )
                )
                conn.commit()
                conn.close()
                
                self.send_response(201)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                
                response = {"status": "success", "message": "Order created successfully"}
                self.wfile.write(json.dumps(response).encode('utf-8'))
                
            except Exception as e:
                self.send_response(400)
                self.end_headers()
                self.wfile.write(json.dumps({"status": "error", "message": str(e)}).encode('utf-8'))
                
        elif self.path == "/api/auth/register":
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            try:
                user_data = json.loads(post_data.decode('utf-8'))
                import uuid
                user_id = str(uuid.uuid4())
                
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                # Check if phone already exists
                cursor.execute("SELECT id FROM users WHERE phone = ?", (user_data['phone'],))
                if cursor.fetchone():
                    self.send_response(400)
                    self.end_headers()
                    self.wfile.write(json.dumps({"status": "error", "message": "Bu raqam bilan avval ro'yxatdan o'tilgan!"}).encode('utf-8'))
                    return
                
                cursor.execute(
                    "INSERT INTO users (id, phone, password, name) VALUES (?, ?, ?, ?)",
                    (user_id, user_data['phone'], user_data['password'], user_data['name'])
                )
                conn.commit()
                conn.close()
                
                self.send_response(201)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"status": "success", "user": {"id": user_id, "name": user_data['name'], "phone": user_data['phone']}}).encode('utf-8'))
            except Exception as e:
                self.send_response(400)
                self.end_headers()
                self.wfile.write(json.dumps({"status": "error", "message": str(e)}).encode('utf-8'))
                
        elif self.path == "/api/auth/login":
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            try:
                credentials = json.loads(post_data.decode('utf-8'))
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                cursor.execute("SELECT id, name, phone FROM users WHERE phone = ? AND password = ?", (credentials['phone'], credentials['password']))
                row = cursor.fetchone()
                conn.close()
                
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                if row:
                    self.wfile.write(json.dumps({"status": "success", "user": {"id": row[0], "name": row[1], "phone": row[2]}}).encode('utf-8'))
                else:
                    self.wfile.write(json.dumps({"status": "error", "message": "Telefon raqam yoki parol noto'g'ri!"}).encode('utf-8'))
            except Exception as e:
                self.send_response(400)
                self.end_headers()
                self.wfile.write(json.dumps({"status": "error", "message": str(e)}).encode('utf-8'))
                
        elif self.path == "/api/clear":
            try:
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                cursor.execute("DELETE FROM orders")
                conn.commit()
                conn.close()
                
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                
                response = {"status": "success", "message": "All orders cleared"}
                self.wfile.write(json.dumps(response).encode('utf-8'))
                
            except Exception as e:
                self.send_error(500, f"Database error: {str(e)}")
                
        elif self.path == "/api/settings":
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            
            try:
                settings_data = json.loads(post_data.decode('utf-8'))
                
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                for key, value in settings_data.items():
                    cursor.execute(
                        "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
                        (key, str(value))
                    )
                conn.commit()
                conn.close()
                
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                
                response = {"status": "success", "message": "Settings updated"}
                self.wfile.write(json.dumps(response).encode('utf-8'))
                
            except Exception as e:
                self.send_response(400)
                self.end_headers()
                self.wfile.write(json.dumps({"status": "error", "message": str(e)}).encode('utf-8'))
                
        elif self.path == "/api/products":
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            try:
                product = json.loads(post_data.decode('utf-8'))
                prod_id = product.get('id', product.get('name'))
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                cursor.execute(
                    "INSERT INTO products (id, name, desc_uz, desc_ru, desc_en, price_uz, price_ru, price_en, badge_uz, badge_ru, badge_en, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        prod_id, product.get('name', ''), 
                        product.get('desc_uz', ''), product.get('desc_ru', ''), product.get('desc_en', ''),
                        product.get('price_uz', ''), product.get('price_ru', ''), product.get('price_en', ''),
                        product.get('badge_uz', ''), product.get('badge_ru', ''), product.get('badge_en', ''),
                        product.get('image_url', 'assets/bottle.png')
                    )
                )
                conn.commit()
                conn.close()
                self.send_response(201)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"status": "success", "id": prod_id}).encode('utf-8'))
            except Exception as e:
                self.send_response(400)
                self.end_headers()
                self.wfile.write(json.dumps({"status": "error", "message": str(e)}).encode('utf-8'))
        else:
            self.send_error(404, "Not Found")

    # PUT request handler (updates order status or product)
    def do_PUT(self):
        if self.path.startswith("/api/orders/"):
            order_id = self.path.split("/")[-1]
            content_length = int(self.headers['Content-Length'])
            put_data = self.rfile.read(content_length)
            
            try:
                data = json.loads(put_data.decode('utf-8'))
                new_status = data['status']
                
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                cursor.execute("UPDATE orders SET status = ? WHERE id = ?", (new_status, order_id))
                conn.commit()
                conn.close()
                
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                
                response = {"status": "success", "message": f"Order {order_id} status updated"}
                self.wfile.write(json.dumps(response).encode('utf-8'))
                
            except Exception as e:
                self.send_response(400)
                self.end_headers()
                self.wfile.write(json.dumps({"status": "error", "message": str(e)}).encode('utf-8'))
                
        elif self.path.startswith("/api/products/"):
            prod_id = unquote(self.path[len("/api/products/"):])
            content_length = int(self.headers['Content-Length'])
            put_data = self.rfile.read(content_length)
            try:
                update_data = json.loads(put_data.decode('utf-8'))
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                fields = ['name','desc_uz','desc_ru','desc_en','price_uz','price_ru','price_en','badge_uz','badge_ru','badge_en','image_url']
                set_clauses = []
                values = []
                for key in fields:
                    if key in update_data:
                        set_clauses.append(f"{key} = ?")
                        values.append(update_data[key])
                if set_clauses:
                    values.append(prod_id)
                    cursor.execute(f"UPDATE products SET {', '.join(set_clauses)} WHERE id = ?", tuple(values))
                    conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"status": "success"}).encode('utf-8'))
            except Exception as e:
                self.send_response(400)
                self.end_headers()
                self.wfile.write(json.dumps({"status": "error", "message": str(e)}).encode('utf-8'))
        else:
            self.send_error(404, "Not Found")

    # DELETE request handler (deletes order or product)
    def do_DELETE(self):
        if self.path.startswith("/api/orders/"):
            order_id = self.path.split("/")[-1]
            try:
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                cursor.execute("DELETE FROM orders WHERE id = ?", (order_id,))
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                response = {"status": "success", "message": f"Order {order_id} deleted"}
                self.wfile.write(json.dumps(response).encode('utf-8'))
            except Exception as e:
                self.send_response(400)
                self.end_headers()
                self.wfile.write(json.dumps({"status": "error", "message": str(e)}).encode('utf-8'))
                
        elif self.path.startswith("/api/products/"):
            prod_id = unquote(self.path[len("/api/products/"):])
            try:
                conn = sqlite3.connect(DB_FILE)
                cursor = conn.cursor()
                cursor.execute("DELETE FROM products WHERE id = ?", (prod_id,))
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"status": "success", "id": prod_id}).encode('utf-8'))
            except Exception as e:
                self.send_response(400)
                self.end_headers()
                self.wfile.write(json.dumps({"status": "error", "message": str(e)}).encode('utf-8'))
        else:
            self.send_error(404, "Not Found")


if __name__ == "__main__":
    init_db()
    
    # Run simple HTTP Server
    handler = SaffoRequestHandler
    with socketserver.TCPServer(("", PORT), handler) as httpd:
        print(f"\n=======================================================")
        print(f" SAFFO backend server ishga tushdi!")
        print(f" URL: http://localhost:{PORT}")
        print(f" SQLite bazasi: {os.path.abspath(DB_FILE)}")
        print(f" O'chirish uchun: Ctrl + C tugmalarini bosing")
        print(f"=======================================================\n")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer to'xtatildi.")
            sys.exit(0)
