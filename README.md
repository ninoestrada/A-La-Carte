<!-- PROJECT LOGO -->

<div align="center">

  <h3 align="center" style="font-size: 2.1em; font-weight: bolder;">À La Carte</h3>

  <p align="center">
    A recipe discovery platform for exploring, creating, and organizing dishes.
    <br />
    <br />
    <a href="https://a-la-carte-ten.vercel.app/">View Demo</a>
    ·
    <a href="https://github.com/ninoestrada/A-La-Carte/issues/new">Report Bug</a>
    ·
    <a href="https://github.com/ninoestrada/A-La-Carte/issues/new">Request Feature</a>
  </p>
</div>

![À La Carte Homepage](images/homepage.png)

<!-- ABOUT THE PROJECT -->

## 📖 About the Project

**À La Carte** is a full-stack web application designed to make discovering, creating, and organizing recipes easier and more enjoyable.

Finding something to cook often involves searching across multiple websites, comparing recipes, and looking for ingredient substitutions. Favorite recipes can also become scattered across websites, bookmarks, and personal notes. À La Carte grew out of the idea of bringing all of this together in one place.

The application currently allows users to explore recipes, discover dishes from TheMealDB, and create personal recipes.

The long-term vision is to help users discover recipes based on ingredients they already have, explore suitable substitutions, compare dishes, and receive personalized recommendations based on their tastes and favorite chefs. It also aims to provide a space where users can save their favorite dishes, share recipes with friends, and discover what others are cooking.

Inspired by the experience of browsing a restaurant menu, À La Carte combines a playful visual design with practical cooking tools to make cooking more approachable, flexible, and personal.

### ✨ Features

- **Recipe Discovery:** Explore public recipes and dishes from TheMealDB.
- **Menu & Gallery Views:** Switch between different layouts to browse recipes.
- **Recipe Search:** Search for recipes by name, ingredient, cuisine, or category.
- **Recipe Details:** View ingredients, cooking instructions, photographs, and instructional videos for external recipes when available.
- **Recipe Categories:** Discover dishes through curated recipe sections.
- **Recipe Creation:** Create personal recipes with custom ingredients, cooking instructions, dietary tags, and photos.
- **Ingredient Illustrations:** Display ingredient icons alongside recipe ingredients.
- **User Authentication:** Sign in with Google to create and access personal recipes.
- **My Recipes:** View recipes created through a personal account.
- **Responsive Design:** Browse recipes using layouts that adapt to desktop and mobile devices.

### 🛠️ Tech Stack

| Frontend | Backend |
| :---: | :---: |
| [![TypeScript][TypeScript.com]][TypeScript-url] | [![Supabase][Supabase.com]][Supabase-url] |
| [![React][React.com]][React-url] | [![Postgres][Postgres.com]][Postgres-url] |
| [![Next.js][Next.js.com]][Next.js-url] | [![Node.js][Node.js.com]][Node.js-url] |
| [![Mantine][Mantine.com]][Mantine-url] | [![Zod][Zod.com]][Zod-url] |
| [![GSAP][GSAP.com]][GSAP-url] | [![TheMealDB][TheMealDB.com]][TheMealDB-url] |

**Development & Infrastructure:** [Vercel](https://vercel.com/), [Vercel Analytics](https://vercel.com/analytics), [Google Analytics](https://analytics.google.com/), [GitHub Actions](https://github.com/features/actions)

<!-- ARCHITECTURE -->

## 🏗️ Architecture

The diagram below shows how the different parts of À La Carte work together, from the web app and application server to Supabase and external services.

![À La Carte System Architecture](images/architecture.jpg)

<!-- GETTING STARTED -->

## 📦 Getting Started

### 💾 Installation

**Prerequisites:** Node.js 20.9 or later and npm.

1. Clone the repository and navigate to the project directory.

   ```sh
   git clone https://github.com/ninoestrada/A-La-Carte.git
   cd A-La-Carte
   ```

2. Install dependencies.

   ```sh
   npm install
   ```

3. Create a project in the [Supabase dashboard](https://supabase.com/dashboard).

4. Create a `.env.local` file in the project root and add the following environment variables.

   ```env
   NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
   THEMEALDB_API_KEY=your-themealdb-api-key
   ```

   Google Analytics is optional. To enable it, add your measurement ID.

   ```env
   NEXT_PUBLIC_GA_MEASUREMENT_ID=your-measurement-id
   ```

5. Set up the database tables for recipes, ingredients, and cooking instructions. Apply the SQL files in `supabase/migrations` after creating the required tables.

   The current migration files assume these tables already exist and do not create the database from scratch.

6. Enable Google sign-in through Supabase Authentication. Configure your Google OAuth credentials and the appropriate redirect URLs for `/auth/callback` in Supabase, and add the Supabase callback URL to your Google OAuth settings.

7. Set up recipe image storage using the storage migration in `supabase/migrations`.

### ▶️ Running the Program

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser, or use the local URL shown in your terminal.

### 🧪 Testing

À La Carte includes automated tests using Vitest and React Testing Library to verify recipe search, external API integration, recipe data processing, and user interface behavior.

To run the tests locally:

```sh
npm test
```

<!-- GROCERY PRICE DATA -->

## 🛒 Grocery Price Data

À La Carte collects grocery prices from two sources:

- [U.S. Bureau of Labor Statistics (BLS)](https://www.bls.gov/): Provides average grocery prices across the United States.
- [Open Prices by Open Food Facts](https://prices.openfoodfacts.org/): Provides grocery prices contributed by the community under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1.0/).

Prices are stored in Supabase and scheduled to update weekly through GitHub Actions.

### Setting Up Price Updates

To set up weekly price updates for your own copy of À La Carte, create a GitHub environment named `grocery-prices` and allow only the `main` branch.

Add your Supabase project URL as an environment variable named `NEXT_PUBLIC_SUPABASE_URL` and your Supabase secret key as an environment secret named `SUPABASE_SECRET_KEY`.

You can also update prices manually from the Actions tab on GitHub.

<!-- LICENSE -->

## 📜 License

Distributed under the MIT License. See [`LICENSE`](LICENSE) for more information.

<!------- MARKDOWN LINKS & IMAGES ------->

[React.com]: https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[React-url]: https://react.dev/
[TypeScript.com]: https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white
[TypeScript-url]: https://www.typescriptlang.org/
[Next.js.com]: https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white
[Next.js-url]: https://nextjs.org/
[Mantine.com]: https://img.shields.io/badge/Mantine-339AF0?style=for-the-badge&logo=mantine&logoColor=white
[Mantine-url]: https://mantine.dev/
[Supabase.com]: https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white
[Supabase-url]: https://supabase.com/
[Postgres.com]: https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white
[Postgres-url]: https://www.postgresql.org/
[Node.js.com]: https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white
[Node.js-url]: https://nodejs.org/
[GSAP.com]: https://img.shields.io/badge/GSAP-000000?style=for-the-badge&logo=GSAP
[GSAP-url]: https://gsap.com/
[Zod.com]: https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white
[Zod-url]: https://zod.dev/
[TheMealDB.com]: https://img.shields.io/badge/TheMealDB-8B4513?style=for-the-badge
[TheMealDB-url]: https://www.themealdb.com/
