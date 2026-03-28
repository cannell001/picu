import sqlite3

# Connect to database
con = sqlite3.connect("demo.db")
cur = con.cursor()

# Get a list of all table names in the database
cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables = cur.fetchall()

if tables:
    for table_name, in tables:
        cur.execute(f"DROP TABLE IF EXISTS {table_name};")
        print(f"  Deleted table: {table_name}")
    con.commit()
    print("\n All tables deleted successfully.")
else:
    print("No tables found in the database.")

con.close()
