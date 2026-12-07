CREATE TABLE public.items_cotizables (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nombre text NOT NULL CHECK(char_length(nombre) BETWEEN 1 AND 160),
 categoria text NOT NULL CHECK(categoria IN ('Tortas','Cupcakes','Postres','Bocaditos','Kits Evento')),
 porciones_info text NOT NULL DEFAULT '' CHECK(char_length(porciones_info)<=160),
 unidad text NOT NULL CHECK(unidad IN ('unidad','caja','docena','kit')),
 precio_unitario numeric(12,2) NOT NULL CHECK(precio_unitario BETWEEN 0 AND 1000000),
 descripcion text NOT NULL DEFAULT '' CHECK(char_length(descripcion)<=300),
 imagen_url text NOT NULL DEFAULT '', activo boolean NOT NULL DEFAULT true, orden integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.items_cotizables TO anon, authenticated;
GRANT ALL ON public.items_cotizables TO service_role;
ALTER TABLE public.items_cotizables ENABLE ROW LEVEL SECURITY;
CREATE POLICY active_catalog_read ON public.items_cotizables FOR SELECT TO anon, authenticated USING (activo=true);
CREATE INDEX items_cotizables_active_category_idx ON public.items_cotizables(categoria,orden) WHERE activo=true;
CREATE TABLE public.cotizaciones (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
 nombre_cliente text NOT NULL CHECK(char_length(btrim(nombre_cliente)) BETWEEN 1 AND 100),
 telefono text NOT NULL DEFAULT '' CHECK(char_length(telefono)<=25 AND telefono ~ '^[+0-9 ()-]*$'),
 fecha_evento date, notas text NOT NULL DEFAULT '' CHECK(char_length(notas)<=500),
 tipo_entrega text NOT NULL CHECK(tipo_entrega IN ('Retiro en pastelería','Envío a domicilio')),
 detalle_json jsonb NOT NULL CHECK(jsonb_typeof(detalle_json)='array' AND jsonb_array_length(detalle_json) BETWEEN 1 AND 100),
 total numeric(14,2) NOT NULL CHECK(total>=0), moneda text NOT NULL DEFAULT 'USD' CHECK(moneda='USD')
);
GRANT ALL ON public.cotizaciones TO service_role;
REVOKE ALL ON public.cotizaciones FROM anon, authenticated;
ALTER TABLE public.cotizaciones ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.cotizaciones IS 'Private customer quotations: no direct public reads or writes. Creation only through validated crear_cotizacion RPC.';
INSERT INTO public.items_cotizables (id,nombre,categoria,porciones_info,unidad,precio_unitario,descripcion,orden) VALUES
('00000000-0000-4000-8000-000000000001','Torta de chocolate','Tortas','12–15 porciones','unidad',32,'Bizcocho húmedo, ganache de chocolate y un toque de felicidad.',1),
('00000000-0000-4000-8000-000000000002','Torta Red Velvet','Tortas','12–15 porciones','unidad',38,'Suave, aterciopelada y cubierta con frosting de queso crema.',2),
('00000000-0000-4000-8000-000000000003','Cupcakes de vainilla','Cupcakes','6 cupcakes','caja',12,'Pequeños caprichos con buttercream de vainilla artesanal.',3),
('00000000-0000-4000-8000-000000000004','Brownies artesanales','Bocaditos','12 bocaditos','docena',15,'Chocolate intenso, centro suave y una delicada corteza.',4),
('00000000-0000-4000-8000-000000000005','Cheesecake de fresa','Postres','6 vasitos','caja',18,'Cremoso cheesecake con fresas y base de galleta.',5),
('00000000-0000-4000-8000-000000000006','Kit Dulce Celebración','Kits Evento','Torta + 12 cupcakes','kit',65,'Una torta de 15 porciones y 12 cupcakes para compartir.',6);
CREATE FUNCTION public.crear_cotizacion(p_datos jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_item jsonb; v_product public.items_cotizables%ROWTYPE; v_qty integer; v_seen uuid[] := '{}'; v_detail jsonb := '[]'; v_total numeric := 0; v_id uuid; v_created timestamptz; v_name text; v_phone text; v_notes text; v_delivery text; v_date date;
BEGIN
 IF p_datos IS NULL OR jsonb_typeof(p_datos) <> 'object' OR octet_length(p_datos::text)>50000 THEN RAISE EXCEPTION 'Invalid quotation'; END IF;
 IF jsonb_typeof(p_datos->'nombre_cliente') IS DISTINCT FROM 'string' OR jsonb_typeof(p_datos->'telefono') IS DISTINCT FROM 'string' OR jsonb_typeof(p_datos->'notas') IS DISTINCT FROM 'string' OR jsonb_typeof(p_datos->'tipo_entrega') IS DISTINCT FROM 'string' OR jsonb_typeof(p_datos->'fecha_evento') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Invalid customer fields'; END IF;
 v_name:=btrim(p_datos->>'nombre_cliente'); v_phone:=btrim(p_datos->>'telefono'); v_notes:=btrim(p_datos->>'notas'); v_delivery:=p_datos->>'tipo_entrega';
 IF char_length(v_name) NOT BETWEEN 1 AND 100 OR char_length(v_phone)>25 OR v_phone !~ '^[+0-9 ()-]*$' OR char_length(v_notes)>500 OR v_delivery NOT IN ('Retiro en pastelería','Envío a domicilio') THEN RAISE EXCEPTION 'Invalid customer information'; END IF;
 IF p_datos->>'fecha_evento' <> '' THEN
  IF p_datos->>'fecha_evento' !~ '^\d{4}-\d{2}-\d{2}$' THEN RAISE EXCEPTION 'Invalid date'; END IF;
  v_date := (p_datos->>'fecha_evento')::date;
 END IF;
 IF jsonb_typeof(p_datos->'items') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid items'; END IF;
 IF jsonb_array_length(p_datos->'items') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Select at least one product'; END IF;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_datos->'items') LOOP
  IF jsonb_typeof(v_item->'cantidad') IS DISTINCT FROM 'number' OR (v_item->>'cantidad') !~ '^[0-9]{1,3}$' THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
  v_qty := (v_item->>'cantidad')::integer;
  IF v_qty NOT BETWEEN 1 AND 999 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
  IF (v_item->>'id')::uuid = ANY(v_seen) THEN RAISE EXCEPTION 'Duplicate product'; END IF;
  SELECT * INTO v_product FROM public.items_cotizables WHERE id=(v_item->>'id')::uuid AND activo=true FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Product unavailable'; END IF;
  v_seen := array_append(v_seen,v_product.id);
  v_detail := v_detail || jsonb_build_array(jsonb_build_object('id',v_product.id,'nombre',v_product.nombre,'porciones_info',v_product.porciones_info,'unidad',v_product.unidad,'cantidad',v_qty,'precio_unitario',v_product.precio_unitario,'subtotal',v_qty*v_product.precio_unitario));
  v_total := v_total + v_qty*v_product.precio_unitario;
 END LOOP;
 INSERT INTO public.cotizaciones(nombre_cliente,telefono,fecha_evento,notas,tipo_entrega,detalle_json,total)
 VALUES(v_name,v_phone,v_date,v_notes,v_delivery,v_detail,v_total) RETURNING id,created_at INTO v_id,v_created;
 RETURN jsonb_build_object('id',v_id,'created_at',v_created,'cliente',jsonb_build_object('nombre_cliente',v_name,'telefono',v_phone,'fecha_evento',coalesce(v_date::text,''),'notas',v_notes,'tipo_entrega',v_delivery),'detalle',v_detail,'total',v_total);
END;
$$;
REVOKE ALL ON FUNCTION public.crear_cotizacion(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.crear_cotizacion(jsonb) TO anon, authenticated, service_role;