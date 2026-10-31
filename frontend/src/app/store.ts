import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import authReducer from '../features/auth/authSlice';
import { platformApi } from '../features/api/platformApi';
import { tenantApi } from '../features/api/tenantApi';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [platformApi.reducerPath]: platformApi.reducer,
    [tenantApi.reducerPath]: tenantApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware()
      .concat(platformApi.middleware)
      .concat(tenantApi.middleware),
});

// Habilita refetchOnFocus / refetchOnReconnect para las notificaciones.
setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
