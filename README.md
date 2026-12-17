# NODE-MART Kiosk — JavaScript Testing Project

NODE-MART Kiosk is a JavaScript-based cashier application developed as a learning project for Software Testing. This project is designed to practice software testing concepts using **Vitest**, including unit testing, integration testing, parameterized testing, edge case testing, and mock testing.

The application simulates a simple cashier system where users can view products, manage shopping carts, process payments, and generate receipts.

## Project Structure

```text
systemtestingproject/
├── src/
│   ├── cart.js
│   ├── errors.js
│   ├── inventory.js
│   ├── payment.js
│   ├── pricing.js
│   ├── products.js
│   ├── receipt.js
│   └── terminal.js
├── test/
│   ├── practice/
│   ├── tugas/
│   │   ├── cart.test.js
│   │   ├── checkout.integration.test.js
│   │   ├── errors.test.js
│   │   ├── inventory.test.js
│   │   ├── payment.test.js
│   │   ├── pricing.test.js
│   │   ├── products.test.js
│   │   ├── receipt.test.js
│   │   └── terminal.test.js
│   ├── cart.demo.test.js
│   ├── fixtures.js
│   ├── inventory.bughunt.test.js
│   ├── payment.edge.test.js
│   ├── pricing.param.test.js
│   ├── receipt.demo.test.js
│   └── terminal.mock.demo.test.js
├── .gitignore
├── cli.js
├── package-lock.json
├── package.json
├── README.md
└── vitest.config.js
```

## Technologies Used

- **JavaScript** — Main programming language.
- **Node.js** — JavaScript runtime environment.
- **Vitest** — Testing framework.
- **npm** — Package manager.

## Installation

Make sure Node.js and npm are installed on your computer.

Clone the repository:

```bash
git clone https://github.com/vvahyunugraha/systemtesting-wahyunugraha.git
```

Navigate to the project directory:

```bash
cd systemtestingproject
```

Install the dependencies:

```bash
npm install
```

## Running the Application

To run the cashier application through the command line:

```bash
npm run cli
```

## Running Tests

To run the test suite:

```bash
npm test
```

To run the practice tests, if the corresponding script is configured in `package.json`:

```bash
npm run practice
```

## Test Cases

The test cases developed for the assignment are stored in the **`test/tugas/`** directory.

| File | Testing Focus |
|---|---|
| `cart.test.js` | Shopping cart functionality |
| `checkout.integration.test.js` | Checkout integration |
| `errors.test.js` | Error handling |
| `inventory.test.js` | Inventory management |
| `payment.test.js` | Payment processing |
| `pricing.test.js` | Product pricing and calculations |
| `products.test.js` | Product management |
| `receipt.test.js` | Receipt generation |
| `terminal.test.js` | Terminal functionality |

The `test/` directory also contains demonstration tests, fixtures, edge case tests, parameterized tests, mock tests, and a bug-hunting exercise.

## Project Objectives

This project aims to:

1. Understand the fundamentals of software testing using JavaScript.
2. Implement unit testing for individual application modules.
3. Perform integration testing between related modules.
4. Test boundary conditions and edge cases.
5. Use parameterized tests to validate multiple input scenarios.
6. Apply mocks and fixtures during testing.
7. Identify and handle errors in application functionality.

## Author

**Wahyu Nugraha**

Software Engineering Student
