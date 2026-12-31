-- Associate recipe creation requests with their saved recipes.
-- Prevent the same request from creating multiple recipes for one user.

ALTER TABLE public.recipes
  ADD COLUMN creation_request_id uuid,
  ADD CONSTRAINT recipes_user_creation_request_unique
    UNIQUE (user_id, creation_request_id);

-- Return an existing recipe or create one for a new request.
CREATE FUNCTION public.create_recipe_once(
  p_creation_request_id uuid,
  p_title text,
  p_cuisine text,
  p_cook_time_minutes integer,
  p_dietary_tags text[],
  p_ingredients jsonb,
  p_instructions jsonb,
  p_servings integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
  v_recipe_id uuid;
  v_image_url text;
BEGIN
  v_user_id := (SELECT auth.uid());

  IF (SELECT auth.role()) IS DISTINCT FROM 'authenticated'
     OR v_user_id IS NULL
  THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_creation_request_id IS NULL THEN
    RAISE EXCEPTION 'Recipe creation request ID is required';
  END IF;

  -- Process only one creation request at a time for the same user and draft.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      v_user_id::text || ':' || p_creation_request_id::text,
      0
    )
  );

  SELECT id, image_url
  INTO v_recipe_id, v_image_url
  FROM public.recipes
  WHERE user_id = v_user_id
    AND creation_request_id = p_creation_request_id;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'recipeId', v_recipe_id,
      'wasCreated', false,
      'imageUrl', v_image_url
    );
  END IF;

  -- Reuse the existing recipe creation function and its validation.
  v_recipe_id := public.create_recipe(
    p_title,
    p_cuisine,
    p_cook_time_minutes,
    p_dietary_tags,
    p_ingredients,
    p_instructions,
    p_servings
  );

  UPDATE public.recipes
  SET creation_request_id = p_creation_request_id
  WHERE id = v_recipe_id
    AND user_id = v_user_id
  RETURNING image_url INTO v_image_url;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unable to associate the saved recipe with its request';
  END IF;

  RETURN jsonb_build_object(
    'recipeId', v_recipe_id,
    'wasCreated', true,
    'imageUrl', v_image_url
  );
END;
$function$;

-- Allow only authenticated users to create recipes through this function.
REVOKE EXECUTE ON FUNCTION public.create_recipe_once(
  uuid, text, text, integer, text[], jsonb, jsonb, integer
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_recipe_once(
  uuid, text, text, integer, text[], jsonb, jsonb, integer
) TO authenticated;
