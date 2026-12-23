# TradeLog

TradeLog is a web application built with React that helps users track their trade logs. The application provides functionalities to add, edit, delete trade logs, and view all trades and the most recent trades. Authenticated users can also view and add comments to trades, view their profiles.

## Features

### Public Features

- **User Registration and Login**: Users can register and log into the system.
- **View Trade Logs**: View a list of all trade logs.
- **View Comments on Trades**: Non-logged-in users can only view comments.
- **View Screenshots**: Trades and their screenshots are public. Anyone who can reach the API can read them without logging in.

### Private Features (Authenticated Users Only)

- **Add Trade Log**: Allows authenticated users to add a new trade log with details such as date, ticker, volume, and price.
- **Edit Trade Log**: Authenticated users can edit their existing trade logs.
- **Delete Trade Log**: Allows authenticated users to delete unwanted trade logs.
- **Add Comments on Trades**: Logged-in users can add comments to trades.
- **User Profile**: Displays Username, email and all trades made by the user.

### Auth Guards

- Guards to manage authenticated and unauthenticated user access.

## Installation

Follow these steps to run the project locally:

### Client

1. Clone the repository:
    ```sh
    git clone https://github.com/PetkoKrPetkov/TradeLog.git
    ```
2. Navigate to the client directory:
    ```sh
    cd TradeLog/client
    ```
3. Install dependencies:
    ```sh
    npm install
    ```
4. Start the client application:
    ```sh
    npm run dev
    ```
The application will be available at `http://localhost:2112`.

### Server (server-2: Express + Prisma)

1. From the repository root, go to the server directory:
    ```sh
    cd server-2
    ```
2. Install dependencies:
    ```sh
    npm install
    ```
3. Create your own `.env` from the example (no `.env` is included in the repository):
    ```sh
    cp .env.example .env
    ```
    - `DATABASE_URL` (SQLite): `file:./dev.db`. Prisma resolves it relative to `prisma/`, so the file is `server-2/prisma/dev.db`. Database files are ignored by git.
    - `JWT_SECRET`: required, the API does not start without it. Generate a value with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
    - `CLIENT_ORIGIN`: `http://localhost:2112`, the address of the client.
4. Generate the Prisma client and create the database tables:
    ```sh
    npm run prisma:generate
    npx prisma migrate deploy
    ```
5. Optional: add demo data. This creates two invented users, `alice@example.com` and `bob@example.com`, both with the password `demo-password`. Use it only on a local database:
    ```sh
    npm run seed
    ```
6. Start the API:
    ```sh
    npm run dev
    # or
    npm start
    ```
API runs on `http://localhost:3030`.

Run the API tests with `npm test`. They use a temporary database and upload folder, not your own data.

Legacy server (server-1.0.0) is kept for reference but is not used by the React app anymore.

### Client API URL

The client can target any API base by setting `VITE_API_URL`:

```sh
cd client
echo VITE_API_URL=http://localhost:3030 > .env
```

If not set, it defaults to `http://localhost:3030` via `src/config.js`.

## Technologies Used

- **React** - JavaScript library for building user interfaces
- **React Router** - For handling routing within the application
- **Fetch API** - For making HTTP requests
- **Zod** - For validating the trade forms
- **CSS Modules** - For styling components
- **localStorage** - For storing tokens and other client-side information
- **Express** - For the REST API
- **Prisma** and **SQLite** - For storing the data
