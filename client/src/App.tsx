import { RouterProvider } from 'react-router-dom';

import { createAppRouter } from './app/routes';

const router = createAppRouter();

/**
 * Akar aplikasi: router dengan guard peran. `AuthProvider` dipasang di
 * `main.tsx` agar state sesi berada di atas router.
 */
export function App() {
  return <RouterProvider router={router} />;
}
