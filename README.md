# NODE-MART Kiosk — JavaScript Testing Practice Ground

NODE-MART Kiosk adalah aplikasi kasir berbasis JavaScript yang dikembangkan sebagai media praktik dan pembelajaran **Software Testing** menggunakan [Vitest](https://vitest.dev).

Project ini dirancang untuk mempraktikkan beberapa teknik pengujian perangkat lunak, seperti:

- Unit Testing
- Parametrized Testing
- Edge and Boundary Testing
- Mocking and Spying
- Golden-output Testing
- End-to-End Checkout Testing

## Project Structure

```text
systemtestingproject/
├── src/                       # Source code aplikasi
│   ├── products.js            # Product catalog dan barcode validation
│   ├── cart.js                # Cart management dan quantity validation
│   ├── pricing.js              # Coupon, discount, tax, dan pricing
│   ├── payment.js              # Payment dan change calculation
│   ├── terminal.js             # Card terminal dan retry mechanism
│   ├── inventory.js            # Inventory dan stock management
│   └── receipt.js              # Receipt formatting
│
├── test/
│   ├── fixtures.js             # Shared test factories
│   ├── cart.demo.test.js       # Unit testing examples
│   ├── pricing.param.test.js   # Parametrized testing examples
│   ├── payment.edge.test.js    # Edge and boundary testing
│   ├── receipt.demo.test.js    # Golden-output testing
│   ├── terminal.mock.demo.test.js # Mocking and spying examples
│   ├── inventory.bughunt.test.js   # Inventory bug hunting
│   ├── practice/               # Testing practice exercises
│   └── tugas/                  # Test case tugas
│
├── cli.js                      # Interactive cashier application
├── package.json                # Project dependencies and scripts
├── package-lock.json
├── vitest.config.js            # Vitest configuration
├── .gitignore
└── README.md
```

## Test Cases

Seluruh file **test case untuk tugas** disimpan di folder:

```text
test/tugas/
```

Folder tersebut digunakan untuk menyimpan kumpulan test case yang berkaitan dengan tugas mata kuliah Pengujian Perangkat Lunak.

## Technologies

- JavaScript
- Node.js
- Vitest
- npm

## Installation

Clone repository:

```bash
git clone https://github.com/vvahyunugraha/systemtesting-wahyunugraha.git
```

Masuk ke direktori project:

```bash
cd systemtesting-wahyunugraha
```

Install dependencies:

```bash
npm install
```

## Running Tests

Menjalankan seluruh pengujian:

```bash
npm test
```

Menjalankan latihan testing:

```bash
npm run practice
```

## Running the Application

Untuk menjalankan aplikasi kasir melalui terminal:

```bash
npm run cli
```

Beberapa contoh perintah yang dapat digunakan:

```text
menu
scan 3457 2
id 1100
coupon WELCOME10
show
pay cash 25.00
pay card
refund AUTH1 7.00
```

Ketik `help` di dalam aplikasi untuk melihat daftar perintah yang tersedia.

## Learning Objectives

Melalui project ini, pengguna diharapkan dapat memahami penerapan berbagai teknik pengujian perangkat lunak, mengidentifikasi kesalahan pada program, menguji kondisi batas, serta menggunakan mocking dan spying untuk menguji fungsi yang bergantung pada layanan eksternal.

## Course Information

**Course:** Pengujian Perangkat Lunak  
**Project:** NODE-MART Kiosk  
**Testing Framework:** Vitest  
**Repository:** [systemtesting-wahyunugraha](https://github.com/vvahyunugraha/systemtesting-wahyunugraha)
