import { createBrowserRouter } from 'react-router-dom';
import { RootLayout } from '@/layouts/RootLayout';
import { HomePage } from '@/pages/_public/HomePage';
import { NotFoundPage } from '@/pages/_public/NotFoundPage';
import { SignInPage, SignUpPage } from '@/pages/_public/AuthPages';
import { OnboardingPage } from '@/pages/onboarding/OnboardingPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: RootLayout,
    children: [
      { index: true, Component: HomePage },
      { path: 'sign-in', Component: SignInPage },
      { path: 'sign-up', Component: SignUpPage },
      { path: 'onboarding', Component: OnboardingPage },
      { path: 'orgs/:orgRef/onboarding', Component: OnboardingPage },
      { path: 'orgs/:orgRef/dashboard', Component: DashboardPage },
    ],
  },
  { path: '*', Component: NotFoundPage },
]);
