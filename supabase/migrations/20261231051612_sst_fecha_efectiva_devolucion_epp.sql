-- Un registro descuenta el saldo inmediatamente. La devolución debe haberse realizado
-- a más tardar el día de su registro, según la fecha calendario colombiana.
ALTER TABLE sst.epp_returns
  ADD CONSTRAINT epp_return_on_or_before_registration
  CHECK (returned_at <= (created_at AT TIME ZONE 'America/Bogota')::date);
